import Link from "next/link";
import Wordmark from "./Wordmark";

export default function AccountPage({register,children}:{register:boolean;children:React.ReactNode}){
  return <div className="tl-account">
    <header><Wordmark/><Link href={register?"/sign-in":"/sign-up"}>{register?"Sign in":"Create account"}</Link></header>
    <main>
      <section className="tl-intro">
        <p>Apparel merchandising</p>
        <h2>From sample<br/>to <em>shipment.</em></h2>
        <p>{register?"Start your office’s 14-day trial or join as a buyer to follow shared orders.":"Pick up where you left off with sample approvals, production counts and shipment dates."}</p>
        <div aria-hidden="true"><i/><i/><i/><i/><i/></div>
      </section>
      <section className="tl-access">
        <h1>{register?"Create your account":"Welcome back"}</h1>
        <p>{register?"Use your work email to get started.":"Sign in to your Threadline workspace."}</p>
        {children}
      </section>
    </main>
  </div>;
}
