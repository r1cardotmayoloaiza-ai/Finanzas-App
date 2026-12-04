# Panel administrativo de suscripciones

El panel `/admin` requiere una sesión y comprueba permisos dentro de cada función de base de datos. La migración 035 requiere 034 y autoriza inicialmente la cuenta confirmada de Ricardo por su identificador de usuario. El acceso se comprueba en la base de datos, no por el correo enviado por el navegador.

El registro de pagos es manual: no consulta bancos ni cobra al usuario. Cada registro conserva fecha, valor, período y responsable; la activación suma el período a la fecha posterior entre ahora, el fin de prueba y el vencimiento pagado. Las solicitudes de pago incluyen una clave para que un reintento idéntico no duplique el período. Una suscripción activa sin historial previo no demuestra que se haya recibido un pago. Suspender y reactivar conserva el vencimiento y registra el cambio.

La pantalla de vencimiento controla la navegación de la aplicación; todavía no existe un control integral de suscripción en todas las políticas y funciones de la API financiera. El panel y el control de acceso requieren pruebas adicionales de extremo a extremo antes de uso comercial. Los datos financieros individuales no se consultan desde el panel.
