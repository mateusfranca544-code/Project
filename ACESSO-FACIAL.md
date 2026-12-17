# Acesso por verificação facial — versão 1.1

A tela de login foi substituída por uma verificação do aparelho. Não há campo de senha, PIN do aplicativo ou botão para entrar por outro método.

- No primeiro uso, toque em **Ativar no aparelho** para cadastrar a credencial que protege os dados.
- Com a credencial cadastrada, o aplicativo solicita a verificação ao abrir e ao retornar à tela bloqueada.
- Se o navegador exigir um toque, ou se a verificação for cancelada, use **Verificar novamente**.
- Sem suporte seguro a WebAuthn com PRF, o cofre permanece bloqueado. Não existe acesso alternativo por senha.

## Limite do Face ID

O navegador solicita verificação do usuário ao sistema. Ele não consegue exigir exclusivamente reconhecimento facial. O próprio sistema pode oferecer Face ID, Touch ID, Windows Hello ou seu PIN. Não é usada uma câmera com reconhecimento facial improvisado.

## Dados e backups

O conteúdo permanece criptografado com AES-256-GCM. A versão 1.1 não cria nem mantém uma chave alternativa protegida por senha para o novo cofre biométrico.

O backup exige a **mesma credencial** e o **mesmo domínio/endereço do aplicativo** para restaurar. Disponibilidade da credencial em outro aparelho depende do autenticador e de eventual sincronização pelo sistema. Perder a credencial pode tornar cofre e backups irrecuperáveis. Não há senha de recuperação.

Um cofre antigo que já tenha biometria cadastrada passa ao modo exclusivo após uma verificação bem-sucedida. Um cofre antigo protegido somente por senha é preservado, mas não abre nesta versão sem migração. A aplicação não apaga dados antigos nem simula desbloqueio sem a chave.

## Prévia e teste

A interface normal está em `http://127.0.0.1:4173/`. Uma demonstração isolada com dados exclusivamente fictícios está em `http://127.0.0.1:4173/?demo=1`; esse modo não lê nem desbloqueia o cofre real.

Testes automatizados verificaram: criação sem chave de senha, abertura biométrica, backup com a credencial, rejeição de senha, bloqueio sem PRF e preservação do formato antigo. O autenticador é simulado nesses testes. O Face ID real ainda precisa ser validado no iPhone do usuário.

Para executar o pacote, extraia o ZIP e abra `ABRIR-PREVIA.cmd`, ou execute `node scripts/serve.mjs`. Para recompilar: `npm ci`, `npm run build`. A instalação no iPhone continua exigindo hospedagem HTTPS; nenhuma hospedagem externa foi publicada.

As instruções sobre senha alternativa da versão 1.0 foram substituídas por este comportamento.
