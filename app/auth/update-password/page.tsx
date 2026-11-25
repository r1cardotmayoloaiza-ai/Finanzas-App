import { updatePassword } from "../actions";

export default function UpdatePasswordPage() {
  return <main style={{maxWidth:420,margin:"80px auto",padding:24}}><h1>Crear contraseña nueva</h1><form action={updatePassword}><label>Contraseña nueva <input name="password" type="password" minLength={8} required autoComplete="new-password" /></label><button type="submit">Guardar contraseña</button></form></main>;
}
