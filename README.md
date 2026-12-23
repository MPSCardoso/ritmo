# Ritmo

[**Abrir o Ritmo no GitHub Pages**](https://mpscardoso.github.io/ritmo/)

Cronômetro de estudos em português do Brasil para acompanhar o tempo líquido de preparação para a ANPD. Funciona sem conta, anúncios, rastreamento, servidor de aplicação ou APIs de terceiros. O repositório inclui o código e os testes. O build gera a versão estática em `dist/`.

## Rodar o projeto do GitHub

Na pasta do repositório, com Node.js 22.12+ ou 24 LTS, execute os comandos abaixo.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Abra [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Para alterar o código com recarga automática, use `npm run dev`.

## Abrir um pacote que já contém a pasta dist

Extraia o pacote com o build pronto, abra um terminal na pasta que contém `dist` e execute com Python 3.9 ou mais recente.

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

No Windows, use `py -m http.server 4173 --bind 127.0.0.1 --directory dist`. Abra [http://127.0.0.1:4173/](http://127.0.0.1:4173/) no navegador do mesmo computador. Use Ctrl+C para encerrar o servidor. Abrir o HTML pelo gerenciador de arquivos não habilita o PWA.

### Instalar e usar offline

1. Carregue a versão pronta em um navegador atualizado. Abra **Configurações** e aguarde a indicação **Disponível offline neste navegador**.
2. No Chrome ou Edge de computador, use o ícone de instalação da barra de endereços ou **Instalar aplicativo** no menu. No Chrome de Android, use **Adicionar à tela inicial** e depois **Instalar**, quando disponível.
3. Reabra pelo atalho. O cronômetro, o histórico, os relatórios e os backups funcionam sem rede após a preparação do cache.

Para instalar no celular, abra o [Ritmo](https://mpscardoso.github.io/ritmo/) pelo navegador do aparelho. A instalação requer HTTPS ou a origem local do próprio aparelho. O endereço 127.0.0.1 sempre aponta para o dispositivo que o acessa. Para testar no Android com um computador e depuração USB já autorizada, é possível usar `adb reverse tcp:4173 tcp:4173` e abrir o mesmo endereço no Chrome do celular.

### Atualizar no Android

Abra o Ritmo com internet e consulte a versão no fim de **Configurações**. Se a versão ainda for antiga, feche as janelas do Ritmo no Chrome e na lista de aplicativos recentes, aguarde alguns segundos e abra de novo pelo ícone. Preserve os dados do site para manter as sessões. Antes de remover o aplicativo, exporte um backup JSON.

Se o cronômetro tiver ficado ligado por engano, finalize a sessão e toque nela para ajustar o horário de fim. A correção recalcula os totais.

## Estudar e fechar o dia

- Toque em **Iniciar**. Use **Pausar** e **Retomar** entre blocos. **Finalizar** grava a sessão inteira. A lixeira pede confirmação. O botão de expandir ativa o modo foco, e Esc permite sair.
- Para classificar o estudo, abra **Matéria** e escolha **Criar matéria**, selecione uma atividade e use o ícone de nota. Todos esses campos são opcionais. Você pode preenchê-los antes, durante ou depois, tocando na sessão salva.
- Em **Registro manual**, ajuste o início e o fim reais. Cada intervalo representa estudo contínuo. Adicione outros intervalos para descontar pausas. Para corrigir um horário esquecido, finalize e abra o registro para editar. Evite lançar o mesmo período em duas sessões diferentes, pois cada sessão conta separadamente.
- O painel inclui o tempo pendente uma vez. **Copiar resumo do dia** usa apenas as sessões salvas da data, inclusive quando o estudo foi dividido entre manhã e noite. Se o navegador bloquear a cópia, selecione o texto na janela. Nenhum dado é enviado automaticamente.
- **Histórico** permite mudar de data, corrigir e excluir sessões. **Progresso** mostra a semana e a distribuição por matéria. Toque em uma coluna para abrir o dia correspondente. O ícone de sol ou lua alterna o tema.

### Como são calculadas as metas

O dia segue o horário de Brasília (`America/Sao_Paulo`). A semana começa na segunda-feira. Intervalos que atravessam a meia-noite contribuem com a parte correspondente a cada data. A edição ou exclusão atua sobre a sessão inteira.

| Datas inclusivas | Segunda a sexta | Sábado e domingo |
| --- | --- | --- |
| Antes de 22/12/2026 | Sem meta | Sem meta |
| 22/12/2026 a 01/01/2027 | 1h | 1h |
| Desde 02/01/2027 | 2h | 4h |

As metas semanais são a soma das sete metas. A semana de 28/12/2026 a 03/01/2027 soma 13h. Uma semana regular soma 18h. O Anki permanece no histórico, fora dos totais líquidos, gráficos e blocos do resumo. Atividades sem classificação contam normalmente. O tempo real pode ultrapassar a meta.

Use o lápis de **Metas de estudo** e escolha **Criar novo período** para manter as metas anteriores. Informe o primeiro dia, o último dia opcional e os minutos de cada dia da semana. Zero significa sem meta. Em sobreposições, vale o período criado por último. Editar ou excluir uma regra existente recalcula as metas das datas afetadas e preserva as sessões.

## Proteger e transferir os dados

Os registros ficam no IndexedDB deste navegador e desta origem. Computador e celular têm bases independentes. Mudar de navegador, perfil, domínio, protocolo ou porta pode abrir outra base. Limpar os dados do site, remover o perfil ou usar navegação privada pode apagar o histórico.

- **Configurações → Exportar backup JSON** guarda uma cópia versionada das sessões, matérias, metas, tema, rascunho e eventual sessão em andamento. Guarde o arquivo em local seguro. O JSON e o CSV contêm notas em texto simples.
- **Restaurar backup JSON** valida o arquivo antes da confirmação. Finalize ou descarte uma sessão pendente no destino primeiro. As sessões e matérias são combinadas. Se o ID já existe, a versão local da sessão prevalece. Metas, tema e rascunho vêm do arquivo. Uma sessão em execução no backup continuará contando desde o início original. Para migrar de aparelho, prefira finalizar antes de exportar.
- **Exportar sessões em CSV** gera uma linha por intervalo salvo em UTF-8, com separador ponto e vírgula, horários de Brasília, duração e tempo líquido em milissegundos. Anki tem tempo líquido zero. Para obter horas decimais, divida os milissegundos por 3.600.000. O CSV serve para análise, e o JSON para restauração.

## Atualizar o GitHub Pages

A branch `main` contém o código-fonte. O GitHub Pages serve a raiz da branch `gh-pages`. Para atualizar o aplicativo depois de testar uma mudança, gere o build e substitua o conteúdo de `gh-pages` pelos arquivos de `dist/`, mantendo o arquivo vazio `.nojekyll`. Faça commit e envie a branch. Alterações somente em `main` não atualizam o site.

## Desenvolvimento e validação

Use Node.js 22.12+ ou 24 LTS e npm. A execução local foi testada com Node 24.

```sh
npm ci
npm run dev
```

O Vite imprime o endereço local. O service worker só é registrado na versão de produção. Para gerar e abrir essa versão, execute os comandos abaixo.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Para testar, encerre o servidor da porta 4173. Se não houver Chromium em `/usr/bin/chromium`, defina `CHROMIUM_PATH` com o caminho do executável ou instale o navegador com `npx playwright install chromium`.

```sh
npm test
npm run build
npm run test:e2e
```

Vitest usa instantes controlados e IndexedDB em memória. Playwright abre o build em `/ritmo/` com Chromium em perfis de computador e celular, em fuso diferente de Brasília. Os testes cobrem recargas, pausas, Anki, classificações, correções, metas, duas abas, meia-noite, exportação, restauração, teclado, tamanhos de tela e reabertura offline. A emulação móvel não substitui a instalação física no Android.

### Estrutura

- `src/study.ts` contém as regras de tempo, calendário e resumo. O visor usa o relógio do dispositivo. As transições persistem os instantes reais, e a soma ocorre antes da apresentação em minutos ou segundos.
- `src/db.ts` serializa leituras e gravações de cada mudança em uma transação. Um identificador por sessão evita duplicação entre abas. O BroadcastChannel avisa as outras abas.
- `src/timerJournal.ts` registra temporariamente a ação de pausar, retomar ou finalizar no armazenamento local, junto com os horários e a identificação do intervalo. O visor responde ao toque mesmo se o Chrome atrasar a gravação. O registro temporário é removido depois da confirmação no IndexedDB. Se o navegador bloquear o armazenamento temporário, a gravação usa diretamente o IndexedDB.
- `src/files.ts` valida o formato JSON v1 e gera o CSV.
- `src/main.tsx`, `common.tsx`, `forms.tsx`, `reports.tsx` e `style.css` formam a interface React.
- `scripts/cache.mjs` gera o service worker com arquivos e versão do build. Os caminhos relativos permitem servir em subpastas. Fontes, ícones e respectivas licenças acompanham o pacote. Para recriar os PNGs, execute `node scripts/icons.mjs`.
