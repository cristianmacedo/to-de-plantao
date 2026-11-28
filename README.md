# Tô de Plantão

Simulador com modelos 12×36, 24×48, 24×72, 5×2, 6×1 e ciclos personalizados de dias de trabalho e descanso. No primeiro acesso, escolha **Configurar escala** e informe o primeiro plantão de um ciclo, os horários e os intervalos de preparo e descanso.

Somente as configurações da escala ficam no armazenamento local do navegador. Compromissos, folgas, extras e trocas são simulações em memória e expiram ao recarregar ou fechar a página. O cálculo acontece no aparelho. Ao abrir a versão atual, uma agenda local do protótipo anterior é substituída pelas configurações da escala.

Use Node.js 24. Execute `npm ci` e `npm run dev` para abrir a prévia. Execute `npm test` para verificar as regras de calendário e `npm run build` para gerar a versão de publicação. O projeto Vercel todeplantao dispensa variáveis de ambiente.
