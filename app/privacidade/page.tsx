export const metadata = {
  title: "Política de Privacidade | Tô de Plantão",
  description: "Como o Tô de Plantão usa seus dados de login e da agenda.",
};

export default function Privacy() {
  return (
    <main className="privacy">
      <a className="brand" href="/">
        <img className="mark" src="/marca.svg" width="38" height="38" alt="" />
        Tô de Plantão<span className="branddot">.</span>
      </a>
      <h1>Política de Privacidade</h1>
      <small>Atualizada em 23 de dezembro de 2026</small>
      <p>
        Você pode simular sua escala sem criar uma conta. Entrar com o Google
        permite salvar a agenda, acessá-la em outros aparelhos e convidar
        outras pessoas.
      </p>
      <h2>O que fica no navegador?</h2>
      <p>
        Sem login, a escala e as folgas ficam no armazenamento local do navegador.
        As simulações de compromissos e trocas ficam na memória da página.
        Ao iniciar o login, a aba pode guardar temporariamente uma cópia da
        simulação e o código de convite para retomar a operação. Você escolhe
        se quer importar a simulação para sua agenda pessoal.
      </p>
      <p>
        A sessão de login também fica no navegador. Em um aparelho compartilhado,
        saia da conta e limpe os dados deste site para remover também as cópias locais.
      </p>
      <h2>Quais dados recebemos do Google?</h2>
      <p>
        O Google informa seu identificador de conta, nome, e-mail e foto de
        perfil, quando disponível. O Supabase registra esses dados para criar
        e autenticar sua conta. Usamos o e-mail para conferir convites, o nome
        para identificar participantes e a foto para mostrar qual conta está
        aberta. O app não acessa suas mensagens do Gmail nem o Google Agenda.
      </p>
      <h2>Quem pode ver sua agenda?</h2>
      <p>
        Sua agenda começa privada. Guardamos no Supabase a escala, os horários,
        as folgas, os ajustes, os compromissos e as permissões de acesso.
        Quem aceitar um convite com o e-mail indicado poderá ver toda a agenda
        compartilhada, inclusive os títulos dos compromissos. Editores também
        podem alterar e excluir registros. Evite incluir dados de pacientes.
      </p>
      <p>
        O responsável pela agenda pode cancelar convites ou remover participantes.
        Guardamos o e-mail de destino e a permissão de cada convite. O link expira
        em sete dias. O registro pode permanecer até o aceite, cancelamento,
        substituição ou exclusão da agenda.
      </p>
      <h2>Quais serviços usamos?</h2>
      <p>
        A Vercel hospeda o site, o Google autentica sua identidade e o Supabase
        gerencia a sessão e sincroniza a agenda. Esses serviços podem processar
        dados técnicos, como endereço IP e horário de acesso, para operar e
        proteger o serviço. Não vendemos seus dados nem usamos informações do
        Google para publicidade.
      </p>
      <h2>Como consultar ou excluir seus dados?</h2>
      <p>
        Os dados da conta e da agenda ficam armazenados enquanto você mantiver
        a conta, salvo registros que você ou um editor removerem antes. Sair da
        conta ou <a href="https://myaccount.google.com/connections">revogar o acesso no Google</a>{" "}
        não apaga a agenda no Supabase.
      </p>
      <p>
        Para solicitar acesso, correção ou exclusão da conta e da agenda pessoal,
        use o contato de suporte do Tô de Plantão indicado na tela de consentimento
        do Google. Informe apenas o e-mail da conta e o pedido. Nunca envie senhas
        ou códigos de acesso.
      </p>
      <a href="/">← Voltar ao calendário</a>
    </main>
  );
}
