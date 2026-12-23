"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { empty, type Agenda } from "../lib/calendar.types";
import { loadLeaves, loadRules, saveLeaves, saveRules } from "../lib/settings";
import {
  cloud,
  call,
  hasData,
  mergeAgenda,
  type Calendar,
  type Snapshot,
} from "../lib/cloud";
import { Sharing, Modal } from "./sharing";

const draftKey = "todeplantao.login.draft";
const inviteKey = "todeplantao.login.invite";
export type Source = {
  snapshot: Snapshot;
  save: (next: Agenda, revision: number) => Promise<void>;
  guest: boolean;
};
type Props = { brand: ReactNode; children: (source: Source) => ReactNode };

export function Accounts({ brand, children }: Props) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [local, setLocal] = useState<Agenda>(empty);
  const [message, setMessage] = useState("");
  const [login, setLogin] = useState(false);
  const [invite, setInvite] = useState("");
  useEffect(() => {
    try {
      const draft = sessionStorage.getItem(draftKey);
      setLocal(
        draft
          ? JSON.parse(draft)
          : {
              ...empty,
              rules: loadRules(localStorage),
              leaves: loadLeaves(localStorage),
            },
      );
      const params = new URLSearchParams(location.search);
      const token = params.get("convite") || sessionStorage.getItem(inviteKey);
      if (token) {
        setInvite(token);
        sessionStorage.setItem(inviteKey, token);
      }
      if (params.has("error"))
        setMessage("Login interrompido. Tente entrar novamente.");
    } catch {
      setMessage(
        "Armazenamento local indisponível. As alterações valem nesta aba.",
      );
    }
    if (!cloud) {
      setUser(null);
      return;
    }
    const { data } = cloud.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (session) {
        setLogin(false);
        if (location.search) history.replaceState(null, "", location.pathname);
        try {
          sessionStorage.removeItem(draftKey);
        } catch {}
      }
      if (event === "SIGNED_OUT") setMessage("");
    });
    return () => data.subscription.unsubscribe();
  }, []);
  function dismiss() {
    setInvite("");
    sessionStorage.removeItem(inviteKey);
    history.replaceState(null, "", location.pathname);
  }
  async function signIn() {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(local));
      const { error } = await cloud!.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: location.origin + "/",
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      setMessage(
        "Falha ao iniciar o login. Confira as permissões do navegador.",
      );
      setLogin(false);
    }
  }
  async function saveGuest(next: Agenda) {
    setLocal(next);
    try {
      if (next.rules !== local.rules) saveRules(localStorage, next.rules);
      if (next.leaves !== local.leaves) saveLeaves(localStorage, next.leaves);
      sessionStorage.removeItem(draftKey);
    } catch {
      setMessage(
        "Não foi possível salvar neste navegador. As mudanças valem nesta aba.",
      );
    }
  }
  return (
    <>
      <header>
        <div className="bar">
          {brand}
          {user ? (
            <details className="profile">
              <summary>
                {user.user_metadata.avatar_url && (
                  <img
                    alt=""
                    width="30"
                    height="30"
                    src={user.user_metadata.avatar_url}
                  />
                )}
                {user.user_metadata.full_name || user.email}
              </summary>
              <div>
                <p>{user.email}</p>
                <button
                  onClick={async () => {
                    const { error } = await cloud!.auth.signOut({
                      scope: "local",
                    });
                    if (error) setMessage("Falha ao sair. Tente novamente.");
                  }}
                >
                  Sair da conta
                </button>
              </div>
            </details>
          ) : cloud && user === null ? (
            <button onClick={() => setLogin(true)}>Entrar</button>
          ) : null}
        </div>
      </header>
      {message && (
        <p className="account-note" role="status">
          {message}
        </p>
      )}
      {user === undefined ? (
        <p className="loading">Abrindo agenda…</p>
      ) : user ? (
        <Connected
          key={user.id}
          user={user}
          local={local}
          invite={invite}
          dismiss={dismiss}
        >
          {children}
        </Connected>
      ) : (
        <>
          {invite && cloud && (
            <div className="account-note">
              Entre com o e-mail convidado para abrir a agenda.{" "}
              <button onClick={() => setLogin(true)}>Entrar com Google</button>{" "}
              <button onClick={dismiss}>Ignorar</button>
            </div>
          )}
          {children({
            guest: true,
            snapshot: { agenda: local, role: "owner", revision: 0 },
            save: saveGuest,
          })}
        </>
      )}
      <footer className="wrap site-footer">
        <p>Organize plantões e folgas, confira se um compromisso coincide com a escala e compartilhe sua agenda.</p>
        <a href="/privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>
      </footer>
      {login && (
        <Modal title="Entrar na agenda" close={() => setLogin(false)}>
          <p>
            Salve seus planos, abra a agenda em outros aparelhos e convide
            alguém para participar. Seu primeiro acesso cria uma conta.
          </p>
          <p className="login-privacy">
            Usamos seu nome, e-mail e foto do Google para identificar sua conta.{" "}
            <a href="/privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>
          </p>
          <button className="primary auth-action" onClick={signIn}>
            Continuar com Google
          </button>
        </Modal>
      )}
    </>
  );
}

function Connected({
  user,
  local,
  invite,
  dismiss,
  children,
}: {
  user: User;
  local: Agenda;
  invite: string;
  dismiss: () => void;
  children: Props["children"];
}) {
  const [calendars, list] = useState<Calendar[]>([]);
  const [cid, select] = useState("");
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [message, notify] = useState("");
  const [sharing, share] = useState(false);
  const [offer, setOffer] = useState(hasData(local));
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  const generation = useRef(0);
  const saving = useRef(false);
  async function reload(id: string) {
    const request = ++generation.current;
    const [items, record] = await Promise.all([
      cloud!.from("calendars").select("id,name,owner_id"),
      call<Snapshot | null>("read_agenda", { cid: id }),
    ]);
    if (request !== generation.current) return;
    if (items.error) throw items.error;
    list(items.data);
    if (!record) {
      setSnapshot(undefined);
      share(false);
      notify("O acesso a esta agenda foi encerrado.");
      select(items.data.find((c) => c.owner_id === user.id)?.id ?? "");
      return;
    }
    setSnapshot((prev) =>
      prev && prev.revision > record.revision ? prev : record,
    );
  }
  useEffect(() => {
    let live = true;
    call<string>("initialize_account")
      .then((id) => {
        if (live) select(id);
      })
      .catch(() => {
        if (live) notify("Falha ao abrir sua conta. Tente novamente.");
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  useEffect(() => {
    if (!cid) return;
    function refresh() {
      void reload(cid).catch(() =>
        notify("Não foi possível atualizar a agenda. Verifique a conexão."),
      );
    }
    refresh();
    const channel = cloud!
      .channel("calendar-" + cid)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "calendars",
          filter: "id=eq." + cid,
        },
        refresh,
      )
      .subscribe();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      generation.current++;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      void cloud!.removeChannel(channel);
    };
  }, [cid, attempt]);
  function switchTo(id: string) {
    if (id === cid) return;
    generation.current++;
    setSnapshot(undefined);
    share(false);
    select(id);
  }
  async function save(next: Agenda, revision: number) {
    if (saving.current) throw Error("Aguarde a alteração anterior.");
    saving.current = true;
    setBusy(true);
    try {
      const version = await call<number>("save_agenda", {
        cid,
        expected: revision,
        agenda: next,
      });
      setSnapshot((prev) =>
        prev && prev.revision > version
          ? prev
          : { ...snapshot!, agenda: next, revision: version },
      );
      notify("");
    } catch (e) {
      void reload(cid).catch(() => {});
      throw Error(
        e instanceof Error && e.message === "stale_agenda"
          ? "A agenda mudou em outro aparelho. Feche e reabra para revisar antes de salvar."
          : "Falha ao salvar. Confira sua conexão e sua permissão.",
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  async function accept() {
    setBusy(true);
    try {
      const id = await call<string>("accept_invite", { link: invite });
      dismiss();
      switchTo(id);
      notify("");
    } catch {
      notify(
        "Confira se você entrou com o e-mail convidado. O link também pode ter expirado ou já ter sido usado.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function importLocal() {
    if (!snapshot) return;
    if (
      hasData(snapshot.agenda) &&
      !confirm(
        "Combinar as agendas? Em caso de conflito, a configuração deste navegador substituirá a da mesma data na sua conta.",
      )
    )
      return;
    try {
      await save(mergeAgenda(snapshot.agenda, local), snapshot.revision);
      setOffer(false);
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <>
      <div className="account-note">
        {calendars.length > 0 && (
          <select
            disabled={busy}
            aria-label="Agenda atual"
            value={cid}
            onChange={(e) => switchTo(e.target.value)}
          >
            {calendars.map((c) => (
              <option key={c.id} value={c.id}>
                {c.owner_id === user.id ? "Minha agenda" : c.name}
              </option>
            ))}
          </select>
        )}
        {snapshot?.role === "owner" && (
          <button onClick={() => share(true)}>Compartilhar agenda</button>
        )}
        {message && (
          <p role="alert">
            {message}{" "}
            <button
              onClick={() => {
                notify("");
                if (cid)
                  void reload(cid).catch(() => notify("Tente novamente."));
                else retry(attempt + 1);
              }}
            >
              Atualizar
            </button>
          </p>
        )}
        {invite && snapshot && (
          <div>
            Convite para {user.email}{" "}
            <button disabled={busy} onClick={accept}>
              Aceitar convite
            </button>{" "}
            <button onClick={dismiss}>Ignorar</button>
          </div>
        )}
        {!invite && offer && snapshot?.role === "owner" && (
          <div>
            Trazer a escala, as folgas e as simulações deste navegador para sua
            agenda?{" "}
            <button disabled={busy} onClick={importLocal}>
              Importar
            </button>{" "}
            <button onClick={() => setOffer(false)}>Agora não</button>
          </div>
        )}
      </div>
      {sharing && snapshot?.role === "owner" && (
        <Sharing cid={cid} close={() => share(false)} />
      )}
      {snapshot ? (
        <div key={cid + snapshot.role}>
          {children({ snapshot, guest: false, save })}
        </div>
      ) : (
        !message && <p className="loading">Abrindo agenda…</p>
      )}
    </>
  );
}
