# Fluxo sem investimentos

Aplicações e resgates não compõem entradas, saídas, maiores entradas/saídas, resultado do fluxo nem comparação de períodos. A regra vale nos totais mensais e anuais e nos filtros de movimentações. Há um filtro separado para aplicações e resgates; todos os registros continuam no histórico.

O saldo da conta e a conciliação continuam usando todos os movimentos bancários. Exemplo: receita de R$ 3.000, despesa de R$ 250, aplicação de R$ 500 e resgate de R$ 100 resultam em entradas de R$ 3.000, saídas de R$ 250, resultado do fluxo de R$ 2.750 e saldo bancário de R$ 2.350, com abertura zero.

Validação: 25 testes passaram, incluindo totais mensais/anuais, mês contendo apenas aplicações e preservação do saldo; um teste opcional de arquivo privado foi ignorado. Compilação concluída. Importação de OFX fictício e filtros conferidos na interface. Não é necessário reimportar dados já classificados como aplicação ou resgate.
