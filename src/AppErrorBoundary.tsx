import React from 'react';
export class AppErrorBoundary extends React.Component<{children:React.ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<main className="biometric-gate"><h1>Não foi possível abrir esta tela</h1><p>O aplicativo encontrou um erro. Seus dados continuam guardados no cofre.</p><button className="primary" onClick={()=>location.reload()}>Tentar novamente</button><a className="text-button" href="./recuperar.html">Recuperar carregamento sem apagar dados</a></main>:this.props.children;}
}
