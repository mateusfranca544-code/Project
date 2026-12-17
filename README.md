# Minhas Finanças

PWA pessoal, versão 1.1. Importação OFX, controle de duplicidades, saldos, categorias, análises, relatórios PNG/CSV e armazenamento local criptografado.

## Acesso

Somente verificação do aparelho, sem login ou senha alternativa no aplicativo. Exige WebAuthn com PRF. O sistema pode oferecer Face ID, outra biometria ou seu próprio PIN; o navegador não consegue exigir exclusivamente reconhecimento facial. Sem suporte seguro, o cofre permanece bloqueado.

O backup exige a mesma credencial e o mesmo domínio do aplicativo. Perder a credencial pode impedir a recuperação. Consulte [ACESSO-FACIAL.md](ACESSO-FACIAL.md).

## Publicação no GitHub Pages

O workflow `.github/workflows/pages.yml` testa, compila e publica somente `dist/` a cada alteração em `main`.

Para habilitar a primeira publicação: **Settings → Pages → Source → GitHub Actions**. A disponibilidade do Pages depende da visibilidade do repositório e do plano GitHub. Depois de habilitado, execute o workflow em **Actions → Testar e publicar Minhas Financas → Run workflow**.

O endereço definitivo é informado no resultado da publicação. No iPhone, abra esse endereço no Safari e use **Compartilhar → Adicionar à Tela de Início**. Cadastre a verificação biométrica nesse endereço definitivo. Instalação, biometria e funcionamento offline precisam de homologação no aparelho do usuário.

## Privacidade

Este repositório não contém extratos, backups ou dados financeiros reais. O aplicativo não envia as movimentações a servidores. O histórico é criptografado em IndexedDB com AES-256-GCM e desbloqueado pela credencial do aparelho. PNG e CSV exportados não são criptografados.

Saldos com abertura inferida são provisórios; confirme o saldo anterior com o banco. Não há sincronização automática entre dispositivos. A proteção não cobre malware, extensões maliciosas ou alterações maliciosas no código servido. Não houve auditoria externa de segurança.

## Desenvolvimento

```sh
npm ci
npm test
npm run build
npm run preview
```

A prévia local abre em `http://127.0.0.1:4173/`. O caminho `?demo=1` mostra somente dados fictícios em memória e não acessa o cofre real. O teste de OFX privado é opcional via variável `PRIVATE_OFX`; nunca adicione o arquivo ao repositório.

React, TypeScript, Vite, Dexie, Recharts, Web Crypto, WebAuthn e Service Worker. Consulte [VALIDACAO.md](VALIDACAO.md) para a validação da primeira versão.
