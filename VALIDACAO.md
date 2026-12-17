# Validação da versão 1.0

Data: 17/12/2026. Ambiente: Windows, Node.js 24, TypeScript e compilação Vite de produção.

## Testes financeiros e privacidade

**17 testes automatizados aprovados, sem falhas.** O teste privado foi executado com o OFX Nubank fornecido pelo usuário, lido diretamente do anexo temporário; ele não foi copiado para o projeto.

| Verificação | Resultado |
|---|---|
| OFX real | 34 movimentações, 34 FITIDs únicos |
| Reimportação do mesmo OFX | 0 movimentações novas; total mantido em 34 |
| Saldo do extrato | Fecha em centavos inteiros com abertura inferida |
| Conferência independente da abertura | Pendente: exige confirmação do saldo anterior pelo usuário |
| Desfazer uma de duas importações iguais | Preserva as 34 movimentações vinculadas à outra importação |
| Períodos sobrepostos | Acrescenta apenas FITIDs novos |
| FITID com conteúdo divergente | Rejeita integralmente a importação |
| FITID repetido no próprio arquivo | Não duplica movimento nem altera indevidamente a abertura |
| Operações iguais sem FITID | Preserva multiplicidade e solicita decisão explícita para coincidências |
| Datas inexistentes, moeda incompatível e registros truncados | Rejeitados |
| Valores monetários | Centavos inteiros; precisão decimal inválida rejeitada |
| Abertura, saldo anterior, períodos posteriores e importação retroativa | Resultados esperados nos casos sintéticos |
| Transferências | Alteram saldo, sem inflar receita/despesa operacional |
| Cobertura de períodos | Identifica lacunas de extratos |
| CSV | Neutraliza início de fórmula e escapa aspas |
| Criptografia | Ida e volta, senha errada, adulteração, troca de senha e backup portátil verificados |
| Persistência | Envelope em IndexedDB simulado; leitura/restauração e rejeição de gravação concorrente verificadas |
| Compilação | TypeScript e Vite concluídos; cache offline gerado |

O resultado do saldo real não deve ser interpretado como auditoria financeira: a abertura foi obtida por diferença a partir do próprio extrato. Valores, descrições, identificadores de conta e FITIDs reais não estão reproduzidos neste relatório.

## Verificações na interface

- Prévia respondeu HTTP 200 e abriu no navegador integrado.
- Demonstração fictícia renderizou os indicadores e as movimentações.
- Filtro anual recalculou entradas, saídas e saldo anterior.
- Parâmetro de saldo anterior foi alternado.
- Relatório PNG foi gerado e exibido na própria interface.
- Layout foi observado em largura de celular e em 1440 × 1000.
- A compilação atualizada foi reaberta e exibiu a demonstração.

A tentativa de automatizar a seleção de arquivo no navegador integrado foi interrompida pela ferramenta de navegação. Por isso, **não se declara homologação ponta a ponta do seletor de arquivos**. O parser, a importação, a persistência e a reimportação foram testados diretamente por código. O projeto inclui um OFX artificial para repetição manual do fluxo na interface.

## Homologação ainda necessária no dispositivo de destino

- Instalação pelo Safari e abertura do PWA instalado no iPhone.
- Desbloqueio WebAuthn com PRF usando o autenticador real do usuário.
- Restauração do backup no armazenamento real do Safari/PWA e troca de dispositivo.
- Abertura offline no iPhone depois do primeiro carregamento com internet.
- Compartilhamento nativo com WhatsApp, AirDrop, Fotos e Arquivos, conforme suporte do sistema.
- Revisão independente de segurança antes de tratar a solução como produto auditado.

Nenhuma publicação externa foi realizada. Nenhuma senha foi criada em nome do usuário. A prévia usa apenas dados fictícios e o usuário cria seu próprio cofre quando desejar.

## Atualização 1.1

Login removido e acesso exclusivo por WebAuthn + PRF. A nova rodada passou em 17 testes e ignorou apenas o teste privado de OFX, já executado na versão anterior. Compilação concluída. O novo teste usa autenticador simulado; não comprova Face ID em aparelho real. A versão não oferece senha alternativa na interface. Consulte ACESSO-FACIAL.md.

