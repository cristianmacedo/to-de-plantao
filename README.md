# Tô de Plantão

Calendário de plantões e disponibilidade em horário de São Paulo. Visitantes guardam a escala e as folgas no navegador. Compromissos, extras e trocas são temporários. O login pelo Google permite manter a agenda completa na conta e compartilhar por convite.

## Desenvolvimento

Use Node.js 24, `npm ci`, `npm test`, `npm run dev` e `npm run build`. Sem as variáveis de .env.example o app abre como simulador local.

## Ambiente conectado

1. Aplique as migrações de supabase/migrations em ordem uma única vez num projeto Supabase dedicado. A migração inicial já foi aplicada ao projeto todeplantao.
2. Em Authentication, configure a URL do site e permita os endereços exatos de desenvolvimento e prévia. Habilite o provedor Google com o ID e segredo de um cliente OAuth Web. O endereço de retorno do Google é https://<referência>.supabase.co/auth/v1/callback. Mantenha o segredo apenas no Supabase.
3. Use a URL e chave publicável do projeto em .env.local ou nas variáveis do ambiente de hospedagem. Recompile após alterar as variáveis.
4. Entre com duas contas Google em navegadores diferentes. Teste importação na agenda pessoal, convite vinculado ao e-mail, leitura, edição, sincronização e remoção de acesso. Teste também a recusa de um convite já usado ou aberto pela conta errada.

O proprietário gera um link de sete dias e o envia pelo canal que preferir. Um novo convite para o mesmo endereço substitui o anterior. Apenas o proprietário gerencia o acesso. Alterações são gravadas em uma transação por agenda com controle de versão. A agenda aberta recebe atualizações via Realtime e é conferida ao recuperar foco e periodicamente.
