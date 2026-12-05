# Projeto-de-Engenharia-de-Prompt
Projeto de Engenharia de Prompt






Prompt utilizado:

# Desenvolvimento de um Sistema de Informação: Controle Financeiro Pessoal

Desenvolva um **Sistema de Informação para Controle Financeiro Pessoal**, com o objetivo de permitir que usuários organizem, acompanhem e gerenciem suas finanças de maneira simples, eficiente e intuitiva.

O sistema deverá possuir uma interface moderna, organizada e responsiva, com facilidade de utilização.

## 1. Funcionalidades principais

**1. Cadastro de receitas**
- Permitir registrar entradas de dinheiro.
- Informar descrição, valor, categoria e data.
- Exemplos: salário, mesada, trabalhos extras e investimentos.

**2. Cadastro de despesas**
- Permitir registrar gastos pessoais.
- Informar descrição, valor, categoria e data.
- Exemplos: alimentação, transporte, moradia, lazer e educação.

**3. Dashboard financeiro**
- Apresentar o saldo atual do usuário.
- Mostrar o total de receitas.
- Mostrar o total de despesas.
- Apresentar o resultado financeiro mensal.
- Utilizar gráficos para facilitar a visualização dos dados.

**4. Controle de categorias**
- Permitir organizar receitas e despesas por categorias.
- Possibilitar a criação de categorias personalizadas.

**5. Histórico financeiro**
- Exibir todas as movimentações cadastradas.
- Permitir pesquisar, editar e excluir registros.
- Possibilitar filtrar movimentações por período e categoria.

**6. Planejamento financeiro**
- Permitir estabelecer limites de gastos mensais.
- Mostrar quanto já foi utilizado do orçamento.
- Alertar quando o usuário estiver próximo de ultrapassar o limite estabelecido.

**7. Relatórios**
- Gerar relatórios mensais e anuais.
- Comparar receitas e despesas.
- Apresentar gráficos de gastos por categoria.
- Mostrar a evolução do saldo ao longo do tempo.

## 2. Interface do sistema

Desenvolva uma interface contendo:

- Menu lateral de navegação.
- Página inicial com dashboard financeiro.
- Página para cadastrar receitas.
- Página para cadastrar despesas.
- Página de histórico de movimentações.
- Página de planejamento financeiro.
- Página de relatórios.

Utilize cores que transmitam organização e confiança, com preferência por azul, branco e verde.

## 3. Requisitos técnicos

- Desenvolver o sistema utilizando HTML, CSS e JavaScript.
- Criar uma interface responsiva para computadores e dispositivos móveis.
- Implementar funcionalidades reais, evitando botões meramente decorativos.
- Armazenar os dados utilizando LocalStorage, garantindo que as informações permaneçam salvas após atualizar ou fechar o navegador.
- Organizar o código de maneira clara e estruturada.
- Validar os campos dos formulários para evitar informações incorretas.

## 4. Segurança e confiabilidade

- Impedir o cadastro de valores inválidos.
- Solicitar confirmação antes de excluir movimentações.
- Garantir que os cálculos de receitas, despesas e saldo sejam atualizados automaticamente.
- Não utilizar dados financeiros fictícios como se fossem dados reais do usuário.

## 5. Resultado esperado

Entregue um sistema completo e funcional de Controle Financeiro Pessoal, permitindo que o usuário registre suas movimentações, acompanhe seu orçamento, visualize relatórios e tenha maior controle sobre sua situação financeira.

O resultado deve ter aparência de um sistema profissional, com navegação intuitiva, gráficos interativos e funcionalidades efetivamente implementadas.

Forneça todos os arquivos necessários para executar o projeto e explique como iniciar o sistema.






Como o sistema funciona:

O FinControl funciona como um caderno financeiro digital que roda direto no seu navegador, sem precisar de internet ou banco de dados externo.

1. Onde os dados ficam salvos?

Tudo o que você cadastra (receitas, despesas, categorias e limites) é guardado no LocalStorage do próprio navegador. Isso significa que, mesmo se você fechar a aba ou reiniciar o computador, suas informações continuam lá quando você abrir o index.html novamente (desde que use o mesmo navegador no mesmo dispositivo).

2. Como você usa no dia a dia?

Pelo menu lateral à esquerda, você navega entre 6 telas principais:

Dashboard (Tela Inicial)
Mostra o resumo imediato da sua vida financeira: Saldo Atual, Total de Receitas, Total de Despesas e o Resultado do Mês. Também exibe gráficos comparando entradas e saídas e mostrando em quais categorias você gastou mais no mês.

Cadastrar Receitas e Cadastrar Despesas
São os formulários para registrar tudo o que entra (salário, extras, investimentos) e tudo o que sai (alimentação, transporte, moradia, etc.). O sistema valida os campos para impedir valores negativos, zerados ou datas inválidas.

Gerenciar Categorias
Pelo botão no rodapé do menu lateral (ou pelo atalho + Nova categoria nos formulários), você pode criar categorias personalizadas ou remover categorias que não estejam em uso.

Histórico
Lista todas as movimentações registradas. Você pode pesquisar por descrição, filtrar por tipo, categoria ou período, editar qualquer lançamento, exportar para CSV (planilha) ou excluir (com confirmação de segurança antes de apagar).

Planejamento
Permite definir um limite máximo de gastos no mês (e também limites por categoria). Conforme você registra despesas, uma barra mostra quanto do orçamento já foi usado e o sistema exibe um alerta no Dashboard quando você se aproxima ou ultrapassa o limite.

Relatórios
Gera análises Mensais ou Anuais, comparando receitas e despesas, mostrando a taxa de economia, a distribuição de gastos por categoria e um gráfico de linha com a evolução do seu saldo ao longo do tempo.

3. Atualização automática

Sempre que você cadastra, edita ou exclui uma movimentação, o sistema recalcula automaticamente o saldo, os gráficos, o histórico, os alertas de orçamento e os relatórios — sem precisar recarregar a página.
