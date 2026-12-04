import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

/**
 * Waar "Inloggen met VTK" in de app eindigt (`schuss://auth?code=...`). Meestal
 * vangt `openAuthSessionAsync` die link al op; opent het besturingssysteem de
 * app er toch mee, dan landt ze hier en gaat ze gewoon naar het begin.
 *
 * Op het web opent de login in een pop-up die op deze pagina eindigt:
 * `maybeCompleteAuthSession` geeft de URL door aan het venster dat de login
 * startte en sluit de pop-up.
 */
WebBrowser.maybeCompleteAuthSession();

export default function AuthReturn() {
  return <Redirect href="/" />;
}
