<p align="center">
  <img src="https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/branding/dsh-btw-banner.png" alt="DSH BTW" width="100%">
</p>

<div align="center">

# DSH BTW

**Tire dúvidas no DeepSeek Harness, continue no mesmo balão e cole as perguntas e respostas concluídas no rascunho da conversa principal.**

[简体中文](README.zh-CN.md) · [English](README.en.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

[Registro de alterações](CHANGELOG.md) · [Apache-2.0](LICENSE)

[![Licença: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![DSH Web Plugin](https://img.shields.io/badge/DSH%20Web-Plugin-0f766e.svg)](https://github.com/deepseek-ai/deepseek-harness)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)

</div>

> O DSH BTW é um plugin para o DeepSeek Harness mantido pela comunidade, não um produto oficial da DeepSeek AI. Digite `/btw sua pergunta` na conversa atual para obter uma resposta contextual em um balão independente sem interromper a tarefa principal. Compatível com o DSH Web e aplicativos de desktop baseados nele. A partir da versão `1.0.0`, hosts fora da lista compatível são rejeitados com segurança pela barreira de versão (as configurações instaladas e o histórico de conversas são preservados).

## Principais Recursos

- **Perguntas com contexto**: esclareça conceitos, resuma conclusões ou tire dúvidas pontuais com base no histórico atual.
- **Apenas respostas por padrão**: não lê novos arquivos, não acessa a internet, não executa comandos nem edita código.
- **Balão de resposta independente**: suporta Markdown, equações matemáticas, cópia, recolhimento, expansão e fechamento. Várias respostas podem ser visualizadas simultaneamente.
- **Continue no mesmo balão**: cada balão retoma sua própria sessão secundária. Um novo `/btw` abre outro balão sem o histórico dos demais.
- **Cole a conversa no rascunho**: **Colar a conversa no chat principal** acrescenta todas as perguntas e respostas concluídas, em ordem, sem substituir o rascunho nem enviá-lo. Também é possível copiar cada resposta separadamente.
- **Pare só a resposta atual**: interromper uma pergunta de acompanhamento preserva as respostas anteriores. Feche o balão para remover o assunto inteiro.
- **Internacionalização completa e temas**: acompanha os temas claro e escuro do DSH. Oferece suporte nativo a todos os 8 idiomas oficiais (português, inglês, chinês, japonês, espanhol, francês, alemão, russo).

## Capturas de tela

### Pergunta secundária no DSH padrão

A conversa principal continua no mesmo lugar, e o balão da pergunta secundária é exibido diretamente acima da área de entrada.

![Balão de resposta BTW na conversa](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-conversation.png)

### Menu de comandos

Digite `/` e selecione `btw` no menu de comandos, ou digite diretamente `/btw sua pergunta`.

![Entrada btw no menu oficial de comandos](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-command-menu.png)

### Balões de resposta independentes

Cada balão reúne as perguntas e respostas de um assunto. Você pode recolher ou fechar o balão inteiro.

![Múltiplos balões de resposta](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-bubbles.png)

### Configuração de perguntas secundárias

Abra **Plugins** e selecione `@michengai/dsh-btw` para definir as ferramentas permitidas e o estilo das respostas na página de detalhes. O campo de instruções mostra o estilo integrado e pode ser editado diretamente.

![Formulário de configuração de perguntas secundárias](assets/screenshots/btw-settings-panel.png)

### Geração de diagramas

Com `pele_draw` na lista de permissões, a pergunta secundária também pode renderizar fluxogramas sem interferir no chat principal.

![Renderização de diagramas com pele_draw](assets/screenshots/btw-pele-draw.png)

## Ecossistema de soluções DSH

Para obter um ambiente de trabalho completo em desktop, baixe o [DSH Codex Desktop](https://github.com/MichengAI/dsh-codex-desktop/releases). Em ambientes já existentes do [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), instale os plugins de acordo com suas necessidades. A seguir estão 11 plugins desenvolvidos internamente; o escopo real na versão desktop depende das notas da versão e catálogo integrado.

| Plugin | Finalidade |
| --- | --- |
| [Codex UI](https://github.com/MichengAI/dsh-codex-ui) | Organização de projetos e sessões, busca de tarefas e navegação |
| [Agency Agents](https://github.com/MichengAI/dsh-agency-agents) | Escolher e invocar especialistas dedicados por tarefa |
| [Skills Manager](https://github.com/MichengAI/dsh-skills-manager) | Localizar, ativar, criar e importar habilidades locais |
| [Archive Manager](https://github.com/MichengAI/dsh-archive-manager) | Buscar, restaurar e limpar conversas arquivadas |
| [IM Connect](https://github.com/MichengAI/dsh-im-connect) | Atribuir tarefas e receber respostas em plataformas de mensagens |
| [Automation](https://github.com/MichengAI/dsh-automation) | Executar tarefas agendadas e visualizar relatórios |
| [BTW](https://github.com/MichengAI/dsh-btw) | Perguntas contextuais rápidas sem interromper a tarefa principal |
| [Simplify](https://github.com/MichengAI/dsh-simplify) | Limpar e refatorar alterações do Git com `/simplify` |
| [PUA](https://github.com/MichengAI/dsh-pua) | Orientar o agente a corrigir rotas em falhas e validar resultados |
| [Code Review](https://github.com/MichengAI/dsh-code-review) | Iniciar revisões de código independentes com `/review` |
| [Codex Pet](https://github.com/MichengAI/dsh-codex-pet) | Alertas de sessão, aprovação de ferramentas e respostas via pet |

## Pré-requisitos

- DeepSeek Harness instalado.
- Intervalo de suporte do host: DeepSeek Harness a partir de `0.2.2-rc.1` (`>=0.2.2-rc.1 <0.4.0-0`), verificado em `0.2.2-rc.1`, `0.2.2-rc.5`, `0.3.0-rc.1` e `0.3.0-rc.2`. Atualizações dentro da mesma geração não requerem aguardar novas versões do plugin. Nos hosts 0.3.x o runtime de subagentes escolhe o histórico herdado (apenas turnos concluídos), então a pergunta secundária inclui o turno em andamento da conversa principal como texto de referência somente leitura, mantendo o comportamento de hosts anteriores.
- Suporte a idiomas: todos os 8 idiomas integrados (português, inglês, chinês, japonês, espanhol, francês, alemão, russo) são selecionáveis nativamente.
- Hosts anteriores a `0.2.2-rc.1` (incluindo as séries 0.2.0 e 0.2.1) não são mais suportados. Versões não suportadas e modificações destrutivas da geração `0.4.0` serão interceptadas pela barreira de versão. Usuários de hosts anteriores devem permanecer em `1.3.12`; usuários de `0.1.x` devem instalar `0.1.24`.
- Node.js 22+, comando `dsh` funcional no terminal.

## Instalação

Os exemplos abaixo utilizam o perfil `web`. Adapte-os para o seu ambiente conforme necessário. Desative outros plugins que forneçam o comando `/btw` antes da instalação.

### Instalar a partir do código-fonte

Execute estes comandos na raiz do repositório (onde está o `package.json`):

```sh
npm ci --ignore-scripts
npm run build
dsh plugin --profile web add . --ignore-scripts
```

Você também pode informar o caminho absoluto do projeto compilado em **Plugins → Adicionar plugin** no DSH. `@latest` instala a versão publicada no npm, sem alterações locais não publicadas.

### Instalar via npm com um agente

Envie a seguinte instrução para qualquer agente com acesso ao terminal local:

```text
Instale o plugin DSH @michengai/dsh-btw no perfil web local executando: dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/. Após a instalação, execute dsh --profile web --dump-config para confirmar a presença de michengai-btw e me explique como recarregar o DSH e começar a usá-lo.
```

### Instalar via npm manualmente

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/
```

### Recarregar

Instale ou atualize após finalizar as tarefas atuais; aplicativos de desktop podem ser reiniciados automaticamente. Se a alteração não surtir efeito, use a opção de recarregar do aplicativo desktop ou reinicie o serviço `dsh web`. Apenas atualizar a aba do navegador não é suficiente.

Em hosts anteriores a `0.2.2-rc.1` (incluindo as séries 0.2.0 e 0.2.1), a instalação de `@latest` será rejeitada pela barreira de versão e o plugin não será executado. Para hosts 0.2.x anteriores permaneça em `1.3.12`; para `0.1.x`, instale `0.1.24`. A rejeição não remove configurações existentes nem registros da conversa principal.

## Uso

### Pergunta sobre texto selecionado

Selecione um trecho de texto no corpo de uma mensagem da conversa e escolha «Perguntar sobre este texto» na barra flutuante superior. Digite sua pergunta e pressione Enter ou clique em «Explicar isso». Shift+Enter para nova linha, Esc para cancelar. A resposta será exibida em um balão BTW independente, e o texto original da citação poderá ser expandido.

- Suporta parágrafos normais, listas e blocos de código; até 8.000 unidades de código UTF-16 por citação (incluindo espaços). Se o limite for excedido, um aviso será exibido sem truncar o texto.
- A citação é fixada no momento da seleção e não será alterada caso a mensagem continue sendo gerada. O restante do contexto vem da conversa principal no momento do envio.
- Não consome nem apaga o rascunho na caixa de entrada principal; seleções que cruzam múltiplas mensagens, campos de entrada ou saídas de ferramentas não exibirão esse menu.
- A barra também oferece a opção «Adicionar à conversa», anexando a citação ao rascunho existente e focando o campo de entrada sem envio automático. Durante o envio de mensagens, a adição fica suspensa. O clique com o botão direito mantém o menu padrão do navegador.
- Suporta seleções via teclado em elementos de texto; soltar a tecla Shift coloca o foco na barra flutuante. Navegadores sem suporte à API Popover recorrem a uma camada fixa (fixed).
- Separação de áreas com `dsh-better-sidebar`: o BTW processa exclusivamente o corpo da conversa; a visualização de arquivos e o editor preservam a opção original «Adicionar à conversa» da barra lateral sem duplicações.
- As novas opções dependem dos seletores de DOM do texto do host. Em layouts não reconhecidos, o comportamento original do botão direito é preservado e o comando `/btw` continua disponível.

### Pergunta por comando

Em uma conversa com contexto anterior:

```text
/btw Resuma a solução anterior em uma única frase
```

Nas versões do DSH com atalhos, **⌘⌥Y** abre por padrão um campo separado no macOS. Enter envia a pergunta, Shift+Enter insere uma quebra de linha e Esc cancela. O rascunho principal fica intacto. Procure por `BTW` nas configurações de atalhos para mudar a combinação.

| Objetivo | Ação |
| --- | --- |
| Fazer pergunta secundária | Digite `/btw sua pergunta` e envie, ou escolha `btw` no menu `/` |
| Ver a resposta | Aguarde o balão independente surgir sobre a área de entrada |
| Continuar no mesmo assunto | Digite a pergunta na parte inferior do mesmo balão. Enter ou **Continuar perguntando** envia a pergunta; Shift+Enter insere uma quebra de linha. |
| Copiar resposta | Clique no botão de cópia da resposta. |
| Colar a conversa no rascunho | Clique em **Colar a conversa no chat principal** no topo do balão. Só as perguntas e respostas concluídas são acrescentadas. O rascunho existente é preservado e pode ser editado antes de você enviá-lo manualmente. |
| Recolher ou expandir | Clique no ícone de recolhimento/expansão no canto superior direito |
| Parar a resposta atual | Clique em **Parar resposta**. Assim que a resposta de acompanhamento parar, você poderá ler as respostas anteriores e continuar perguntando. Parar a primeira pergunta antes de ela ter resposta fecha o balão. Se não for possível parar a resposta, tente novamente. |
| Fechar balão | Feche balões já finalizados |

Os pares são colados na ordem das perguntas, com os títulos em negrito **Pergunta** e **Resposta** acima do Markdown original. Rodadas sem resposta, com falha ou interrompidas e citações exibidas separadamente não são coladas. É possível colar a conversa mesmo com o balão recolhido.

Caso precise executar comandos, modificar código ou continuar a tarefa principal, use a conversa normal. Por padrão, o BTW responde apenas com base no contexto já existente.

O BTW aceita apenas texto. Se a mensagem contiver imagens ou arquivos anexados, a pergunta secundária será recusada mantendo o texto e os anexos intactos; remova os arquivos e tente novamente.

### Contexto das perguntas de acompanhamento e recuperação após recarregar

- A primeira pergunta de um novo balão usa a ramificação nativa do DSH (fork) para criar uma sessão secundária persistente com um ID fixo, a partir da conversa principal naquele momento. Para cada pergunta de acompanhamento, a fábrica de agentes do host restaura o histórico dessa sessão pelo mesmo ID. A instância é liberada ao concluir a resposta. O BTW não cria outra ramificação da conversa principal nem reenvia as trocas anteriores. A citação original fica no balão. Novas mensagens do chat principal e trocas de outros balões não são incorporadas automaticamente, e a janela de contexto normal do host continua valendo.
- A primeira pergunta tem o título **Pergunta secundária atual do usuário:**. Ao retomar a mesma sessão secundária, a mensagem do usuário contém apenas o texto original da pergunta de acompanhamento. O BTW fornece as regras fixas, o estilo de resposta e as permissões das ferramentas separadamente, no contexto de execução da sessão secundária, sem alterar o histórico herdado do chat principal, as instruções de sistema ou as definições das ferramentas.
- Ao atingir 50 trocas concluídas ou um milhão de unidades de código UTF-16, mantenha o balão aberto e inicie outro assunto com `/btw`.
- Ao recarregar a mesma conversa na mesma aba do navegador, é possível recuperar as trocas concluídas no `sessionStorage`. Como o espaço é limitado, os balões ainda abertos que receberam respostas mais recentemente têm prioridade. Solicitações em andamento não são reenviadas. Fechar um balão apaga sua cópia local; não há sincronização entre dispositivos.
- Para usar os balões, o host precisa salvar as sessões de forma persistente. Se uma sessão secundária já estabelecida não puder ser restaurada, o BTW não a substitui usando o histórico parcial do navegador. Você ainda pode colar as perguntas e respostas anteriores no rascunho. Abra um novo balão com `/btw` para continuar.
- Se um balão tiver apenas a cópia local da versão de teste anterior, a primeira pergunta de acompanhamento após a atualização cria uma nova sessão secundária com as trocas concluídas recentes como referência: até 8 rodadas e 16.000 unidades de código UTF-16 no total. Depois disso, o BTW retoma o histórico da mesma sessão sem reenviar essas trocas.

## Configuração

Os dois campos são opcionais. Por padrão, as respostas usam o estilo integrado e nenhuma ferramenta pode ser chamada.

Acesse **Plugins**, localize `@michengai/dsh-btw` e clique em **Configurações**. A página fica no mesmo local das configurações de `dsh-subagent-default-model`.

| Configuração | Descrição |
| --- | --- |
| **Ferramentas permitidas** | Administradores podem permitir ferramentas explicitamente, uma por linha (por exemplo, `pele_draw`). As ferramentas que não estão na lista não podem ser chamadas. |
| **Instrução personalizada** | Substitui apenas o estilo de resposta integrado. Edite o texto preenchido ou salve o texto original para restaurar o padrão. |

Observações:

- A lista de permissões só afeta as perguntas secundárias, não o chat principal. Incluir uma ferramenta inexistente não a torna disponível.
- `send_message` fica bloqueado em todos os turnos, mesmo que esteja na lista. O BTW não envia a conversa de volta automaticamente. Para levar as trocas concluídas ao chat principal, clique em **Colar a conversa no chat principal** para incluí-las no rascunho e envie você mesmo.
- A instrução personalizada não pode alterar as regras fixas das perguntas secundárias nem as permissões das ferramentas.
- As alterações entram em vigor na próxima pergunta secundária sem necessidade de recarregar o plugin.

### Exemplo: gerar diagramas em perguntas secundárias

O plugin [`dsh-pele`](https://github.com/hesheng01/dsh-pele) oferece a ferramenta `pele_draw`, que renderiza código Mermaid como cartões de diagramas SVG na sessão. Ao adicionar `pele_draw` em **Ferramentas permitidas**, a pergunta secundária também poderá desenhar diagramas.

> Observação: `dsh-pele` é um plugin recente ainda não publicado no npm nem catalogado no mercado de plugins. Para instalar, clone o repositório do GitHub e adicione a pasta `plugin` ao perfil:
>
> ```bash
> git clone https://github.com/hesheng01/dsh-pele.git
> dsh plugin --profile <profile> add <caminho_absoluto>/dsh-pele/plugin
> ```
>
> A primeira integração exige reiniciar o Host.

## Desinstalação

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web remove @michengai/dsh-btw
```

Surte efeito após recarregar o DSH. Desativar ou atualizar não remove nenhum registro da conversa principal.

## Desenvolvimento local

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
npm ci --ignore-scripts
npm run check
```

O comando `npm run check` executa verificação de tipos, testes e compilação.

A base de referência de desenvolvimento e compilação é `0.3.0-rc.2`. O comando `npm run test:compat` compila com essa base e executa a suíte de testes nas versões isoladas do host. Testes de componentes DOM não substituem a validação real em navegadores.

Tanto o GitHub quanto o npm contêm a pasta executável `lib`; após modificar o código-fonte, execute `npm run build` antes de fazer o commit.

## Licença

[Apache-2.0](LICENSE) © 2026 MichengAI.
