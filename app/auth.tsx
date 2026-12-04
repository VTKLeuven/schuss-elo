import { Redirect } from 'expo-router';

/**
 * Waar "Inloggen met VTK" in de app eindigt (`schuss://auth?code=...`). Meestal
 * vangt `openAuthSessionAsync` die link al op; opent het besturingssysteem de
 * app er toch mee, dan landt ze hier en gaat ze gewoon naar het begin.
 */
export default function AuthReturn() {
  return <Redirect href="/" />;
}
