"use client";

const guides=[
 ['Comienza con un presupuesto','Anota lo que recibes y lo que gastas, establece un límite realista y revísalo cada mes.'],
 ['Organiza tus metas','Define un objetivo y registra tu avance. Una meta manual no separa dinero de tus cuentas.'],
 ['Conoce tus deudas','Revisa el capital, la tasa y los vencimientos. Los intereses son distintos del dinero que reduce el capital.'],
 ['Ventas y dinero recibido','Una venta y el ingreso de dinero pueden ocurrir en fechas diferentes. Registra cada operación según corresponda.']
];
export function PrivateGuides(){return <section className="fin-panel fin-budget"><span className="fin-eyebrow">APRENDE A TU RITMO</span><h2>Academia financiera</h2><p>Ideas introductorias para organizar tu dinero.</p>{guides.map(([title,text])=><details key={title}><summary>{title}</summary><p>{text}</p></details>)}<p>Este contenido es educativo y no sustituye asesoría financiera personalizada.</p></section>}
export function PrivateSupport(){return <section className="fin-panel fin-budget"><span className="fin-eyebrow">ESTAMOS PARA AYUDARTE</span><h2>Ayuda y soporte</h2><p>Cuéntanos qué ocurrió y el equipo de Andrex Publicidad atenderá tu solicitud.</p><p>Evita enviar contraseñas, códigos de acceso o información financiera sensible por correo.</p><a href="mailto:andrexpublicidad1@gmail.com">Escribir a soporte</a></section>}
