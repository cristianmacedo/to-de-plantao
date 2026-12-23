"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { call, cloud, type Role } from "../lib/cloud";

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <div className="dialoghead">
        <h2>{title}</h2>
        <button aria-label="Fechar" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
type Member = { user_id: string; email: string; role: Role };
type Invite = { token: string; email: string; role: Role; expires_at: string };
const permissions = (
  <>
    <option value="reader">Leitor</option>
    <option value="editor">Editor</option>
  </>
);
export function Sharing({ cid, close }: { cid: string; close: () => void }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() {
    const [people, links] = await Promise.all([
      call<Member[]>("list_members", { cid }),
      cloud!
        .from("calendar_invites")
        .select("*")
        .eq("calendar_id", cid)
        .gt("expires_at", new Date().toISOString()),
    ]);
    if (links.error) throw links.error;
    setMembers(people);
    setInvites(links.data);
  }
  useEffect(() => {
    void refresh().catch(() => setMessage("Falha ao consultar os acessos."));
  }, [cid]);
  async function update(name: string, fields: Record<string, string>) {
    setBusy(true);
    setMessage("");
    try {
      await call(name, { cid, ...fields });
      await refresh();
      setMessage(
        name === "share_agenda"
          ? "Convite criado. Copie o link abaixo."
          : "Acesso atualizado.",
      );
    } catch {
      setMessage("Confira o e-mail e sua conexão e tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Compartilhar agenda" close={close}>
      <p>
        Leitores consultam toda a agenda. Editores também podem alterar a
        escala, os compromissos e as folgas.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const input = new FormData(e.currentTarget);
          void update("share_agenda", {
            recipient: String(input.get("email")),
            permission: String(input.get("role")),
          });
        }}
      >
        <label>
          E-mail da conta Google
          <input type="email" required name="email" />
        </label>
        <label>
          Permissão<select name="role">{permissions}</select>
        </label>
        <button disabled={busy} className="primary">
          Gerar link de convite
        </button>
      </form>
      <p role="status">{message}</p>
      {invites.map((i) => {
        const link = location.origin + "/?convite=" + i.token;
        return (
          <div className="item access" key={i.token}>
            <b>{i.email}</b>
            <p>
              {i.role === "editor" ? "Editor" : "Leitor"} · válido até{" "}
              {new Date(i.expires_at).toLocaleString("pt-BR")}
            </p>
            <input
              readOnly
              aria-label="Link de convite"
              value={link}
              onFocus={(e) => e.target.select()}
            />
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setMessage("Link copiado.");
                } catch {
                  setMessage("Selecione e copie o endereço do convite.");
                }
              }}
            >
              Copiar link
            </button>
            <button
              disabled={busy}
              onClick={() =>
                update("manage_access", { target: i.token, action: "cancel" })
              }
            >
              Cancelar convite
            </button>
          </div>
        );
      })}
      {members.map((m) => (
        <div className="item access" key={m.user_id}>
          <b>{m.email}</b>
          <select
            aria-label={"Permissão de " + m.email}
            value={m.role}
            disabled={busy}
            onChange={(e) =>
              update("manage_access", {
                target: m.user_id,
                action: e.target.value,
              })
            }
          >
            {permissions}
          </select>
          <button
            disabled={busy}
            onClick={() => {
              if (confirm("Remover o acesso de " + m.email + "?"))
                void update("manage_access", {
                  target: m.user_id,
                  action: "remove",
                });
            }}
          >
            Remover acesso
          </button>
        </div>
      ))}
    </Modal>
  );
}
