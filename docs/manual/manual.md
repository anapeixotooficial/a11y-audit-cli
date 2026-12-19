# Manual de Uso — A11y-Audit CLI

**Versão:** 0.1.0  
**Licença:** Apache-2.0 (Copyright © 2026 Ana Peixoto)  
**Padrão Auditado:** W3C WCAG 2.1 — Nível AA  

---

## 1. Apresentação da Ferramenta

O **A11y-Audit CLI** é um auditor automático de acessibilidade digital voltado para projetos web, pipelines de integração contínua (CI/CD) e ambientes educacionais. Seu objetivo central é identificar violações objetivas das Diretrizes de Acessibilidade para Conteúdo Web (**WCAG 2.1 — Nível AA**) diretamente no código-fonte HTML/CSS e orientar desenvolvedores e estudantes com instruções práticas em **português do Brasil (pt-BR)**.

Diferentemente de ferramentas que exigem o download de navegadores headless de centenas de megabytes, o A11y-Audit CLI executa análise determinística diretamente sobre a árvore DOM estática (`node-html-parser`) combinada com um motor próprio de cálculo de contraste pela fórmula oficial de luminância relativa do W3C. Isso permite execuções em frações de segundo, tanto no computador pessoal quanto em servidores de CI/CD com recursos limitados.

### 1.1 Público-Alvo

- **Estudantes e docentes de computação e design web**, que precisam de feedback imediato e didático durante atividades práticas de HTML e CSS.
- **Equipes de desenvolvimento front-end**, que desejam bloquear regressões básicas de acessibilidade antes da revisão de Pull Requests.
- **Instituições públicas e educacionais**, sujeitas às exigências da Lei Brasileira de Inclusão (Lei nº 13.146/2015) e às recomendações do eMAG/WCAG.

---

## 2. Requisitos e Instalação

### 2.1 Pré-requisitos

| Componente | Versão Mínima | Observação |
| --- | --- | --- |
| Node.js | 22.0.0 | Runtime JavaScript com suporte nativo a ES Modules |
| npm | 10.0.0 | No Windows PowerShell restrito, utilizar `npm.cmd` |
| Git | 2.40+ | Opcional, recomendado para versionamento e CI |

### 2.2 Instalação Local

1. Clone ou baixe o repositório do projeto:
   ```bash
   git clone https://github.com/anapeixotooficial/a11y-audit-cli.git
   cd a11y-audit-cli
   ```
2. Instale as dependências:
   ```bash
   npm install
   ```
3. Compile o código TypeScript:
   ```bash
   npm run build
   ```
4. Verifique se a CLI responde corretamente:
   ```bash
   node dist/cli.js --version
   node dist/cli.js --help
   ```

---

## 3. Guia de Comandos e Parâmetros

A sintaxe geral do comando é:

```bash
npm run audit -- <arquivo-ou-diretorio> [opções]
```

Ou, utilizando o binário compilado em `dist/cli.js`:

```bash
node dist/cli.js <arquivo-ou-diretorio> [opções]
```

### 3.1 Tabela de Opções

| Opção | Valores Aceitos | Padrão | Finalidade |
| --- | --- | --- | --- |
| `<arquivo-ou-diretorio>` | Caminho relativo ou absoluto | Obrigatório | Audita um único arquivo `.html`/`.htm` ou percorre recursivamente uma pasta |
| `--format` | `console`, `json`, `html` | `console` | Define o formato de saída do relatório |
| `--fail-on` | `critical`, `serious`, `moderate`, `none` | `serious` | Severidade mínima que provoca saída com código de erro (`exit code 1`) |
| `--output`, `-o` | Caminho de arquivo | `audit-report.html` (quando `--format html`) | Salva o relatório em disco |
| `--help`, `-h` | — | — | Exibe o guia rápido de uso |
| `--version`, `-v` | — | — | Exibe a versão da ferramenta |

### 3.2 Códigos de Saída (Exit Codes)

| Código | Significado | Uso em CI/CD |
| --- | --- | --- |
| `0` | Auditoria aprovada dentro do limiar `--fail-on` | Pipeline continua normalmente |
| `1` | Foram encontradas violações iguais ou acima do limiar `--fail-on` | Pipeline falha e bloqueia o merge |
| `2` | Erro de execução (argumento inválido ou caminho inexistente) | Alerta de configuração incorreta |

---

## 4. Catálogo Detalhado das 8 Regras WCAG 2.1 AA

O motor determinístico (`src/rules/wcag.ts`) avalia oito critérios fundamentais da recomendação W3C WCAG 2.1:

### 4.1 `WCAG-1.1.1` — Conteúdo Não Textual (Severidade: Crítica)
- **O que verifica:** Todo elemento `<img>` deve possuir um atributo `alt` não vazio. Imagens puramente decorativas devem declarar explicitamente `alt=""` acompanhado de `role="presentation"` (ou `role="none"` / `aria-hidden="true"`).
- **Por que importa:** Leitores de tela anunciam o texto alternativo para pessoas cegas ou com baixa visão. Sem `alt`, o leitor pode ler o nome bruto do arquivo de imagem.
- **Exemplo de correção:**
  ```html
  <!-- Incorreto -->
  <img src="grafico-evasao.png">

  <!-- Correto (informativa) -->
  <img src="grafico-evasao.png" alt="Gráfico da taxa de conclusão por semestre em 2026">

  <!-- Correto (decorativa) -->
  <img src="ornamento.svg" alt="" role="presentation">
  ```

### 4.2 `WCAG-1.3.1` — Informações e Relações em Formulários (Severidade: Séria)
- **O que verifica:** Campos `<input>` (exceto `hidden`, `submit`, `button`, `reset` e `image`), `<select>` e `<textarea>` devem estar associados a um `<label for="id">`, envolvidos por um `<label>`, ou possuir `aria-label` / `aria-labelledby`.
- **Exemplo de correção:**
  ```html
  <label for="matricula">Número de matrícula</label>
  <input id="matricula" name="matricula" type="text" required>
  ```

### 4.3 `WCAG-1.4.3` — Contraste Mínimo (Severidade: Séria)
- **O que verifica:** Calcula a razão de contraste entre cor do texto e cor de fundo (inline ou em blocos `<style>`) utilizando a fórmula oficial de luminância relativa sRGB da WCAG 2.1:
  - **Texto normal:** razão mínima de **4.5:1**.
  - **Texto grande** (`>= 24px` regular ou `>= 18.66px` negrito, além de `<h1>`/`<h2>`): razão mínima de **3.0:1**.
- **Fórmula aplicada:** `Razão = (L1 + 0.05) / (L2 + 0.05)`, onde `L1 >= L2`.
- **Exemplo de correção:** Substituir `#a8a8a8` sobre `#ffffff` (razão `2.39:1`) por `#334155` sobre `#ffffff` (razão `10.3:1`).

### 4.4 `WCAG-2.4.1` — Ignorar Blocos (Severidade: Moderada)
- **O que verifica:** Presença de marco semântico `<main>` (ou `role="main"`) ou link de salto (`skip-link`) apontando para o conteúdo principal.
- **Por que importa:** Usuários que navegam exclusivamente por teclado não precisam pressionar `Tab` dezenas de vezes sobre o menu superior em cada página.

### 4.5 `WCAG-2.4.2` — Página com Título (Severidade: Séria)
- **O que verifica:** Existência de elemento `<title>` não vazio dentro de `<head>`.
- **Por que importa:** É a primeira informação anunciada por leitores de tela ao abrir uma aba do navegador.

### 4.6 `WCAG-2.4.6` — Cabeçalhos e Rótulos (Severidade: Moderada)
- **O que verifica:** Garante hierarquia contínua de cabeçalhos (sem saltos como `<h1>` seguido diretamente de `<h3>`) e alerta para múltiplos `<h1>` na mesma página.

### 4.7 `WCAG-3.1.1` — Idioma da Página (Severidade: Séria)
- **O que verifica:** Presença do atributo `lang` no elemento raiz `<html>` (ex.: `<html lang="pt-BR">`).
- **Por que importa:** Sem `lang`, sintetizadores de voz podem ler um texto em português com pronúncia em inglês.

### 4.8 `WCAG-4.1.2` — Nome, Função, Valor (Severidade: Crítica)
- **O que verifica:** Todo `<button>` e `<a>` visível deve possuir nome acessível (texto visível, `aria-label`, `aria-labelledby`, `title` ou `<img alt="...">` interno).

---

## 5. Formatos de Relatório e Exemplos Práticos

### 5.1 Relatório no Terminal (`--format console`)
Ideal para desenvolvimento local e logs de CI. Exibe crachás coloridos por severidade (`[CRÍTICO]`, `[SÉRIO]`, `[MODERADO]`), linha exata do HTML, trecho do elemento, instrução **"Como corrigir"** e link para a documentação oficial do W3C.

### 5.2 Relatório HTML Acessível (`--format html`)
Gera um arquivo autônomo (`audit-report.html`) pronto para ser aberto em qualquer navegador ou anexado como artefato no GitHub Actions. O próprio relatório segue integralmente a WCAG 2.1 AA (possui `skip-link`, `<main>`, alto contraste e hierarquia semântica), sendo auditado pela suíte de testes do projeto (*dogfooding*).

### 5.3 Relatório Estruturado (`--format json`)
Produz um JSON validado por esquema **Zod** contendo metadados, pontuação geral (`0` a `100%`), contagem por severidade e lista completa de violações por arquivo, facilitando painéis gerenciais ou integração com sistemas acadêmicos de correção automática.

---

## 6. Integração Contínua com GitHub Actions

O repositório inclui o arquivo `action.yml` para reuso direto em outros projetos:

```yaml
- name: Executar A11y-Audit CLI
  uses: anapeixotooficial/a11y-audit-cli@v0.1.0
  with:
    target: 'dist/pages'
    fail-on: 'serious'
    format: 'html'
    output: 'audit-report.html'
```

### Fluxo Recomendado em Projetos Educacionais e Profissionais
1. **Fase inicial (diagnóstico):** configure `fail-on: 'none'` e publique `audit-report.html` como artefato para mapear o passivo atual.
2. **Fase intermediária:** altere para `fail-on: 'critical'` para impedir botões vazios e imagens sem `alt`.
3. **Fase madura (produção):** adote `fail-on: 'serious'` ou `fail-on: 'moderate'` para garantir conformidade contínua com o nível AA.

---

## 7. Solução de Problemas Frequentes

- **Erro de execução no PowerShell do Windows (`npm.ps1 cannot be loaded`):** utilize `npm.cmd` em vez de `npm` (ex.: `npm.cmd run test`).
- **Nenhum arquivo encontrado:** confirme se os arquivos alvo possuem extensão `.html` ou `.htm` e não estão dentro de pastas ignoradas (`node_modules`, `dist`, `.git`, `coverage`).
- **Falso positivo de contraste em cores herdadas de CSS externo:** o motor estático avalia estilos inline e blocos `<style>` internos; caso utilize folhas de estilo externas separadas, declare as variáveis ou classes principais no template HTML auditado ou verifique o contraste final no relatório.

---

*Manual gerado automaticamente a partir de `docs/manual/manual.md` como parte da documentação oficial do projeto A11y-Audit CLI.*
