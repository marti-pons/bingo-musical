# Bingo musical

Bingo amb cançons per jugar en grup des del mòbil: enganxes una llista, envies un enllaç i tothom rep una butlleta diferent. Sense comptes ni instal·lacions.

Va néixer per a un bingo de Sant Esteve en família, amb més de deu mòbils connectats alhora.

## Com es juga

1. **Enganxa l'enllaç d'una llista pública** de Spotify, YouTube, YouTube Music o Apple Music, o escriu les cançons a mà.
2. **Crea la partida.** Qui la crea n'és l'organitzador.
3. **Convida la colla** amb l'enllaç de la partida. Només hi poden entrar els qui el tenen.
4. Posa la música en aleatori. Cadascú marca les cançons que reconeix i veu en directe com van els altres.

L'organitzador tria la mida de les butlletes, revisa els bingos, porta la llista de cançons que han sonat, obre i tanca el xat i pot bloquejar jugadors.

## Com funciona sense servidor propi

La web són fitxers estàtics. La resta s'aguanta en serveis públics gratuïts:

- **Sincronització:** missatges MQTT a través de tres servidors públics alhora (EMQX, HiveMQ i Mosquitto). Si en cau un, la partida continua.
- **Privacitat:** l'enllaç porta un secret aleatori després de `#`, una part que el navegador no envia mai. D'aquest secret surten el nom de la sala i la clau AES-GCM que xifra tots els missatges.
- **Organitzador:** en crear la partida es genera un parell de claus ECDSA. L'enllaç inclou l'empremta de la clau pública, i els mòbils rebutgen qualsevol canvi de partida que no estigui signat amb la privada.
- **Llistes de cançons:** el navegador no pot llegir directament les webs de música, i ho fa a través de [r.jina.ai](https://jina.ai/reader/) (i AllOrigins de reserva), que només reben l'adreça de la llista.

## Límits

- Els serveis públics no donen cap garantia. Si una llista no es pot llegir, sempre es poden escriure les cançons a mà.
- De les llistes llargues se'n llegeixen unes 100 cançons.
- Les llistes han de ser públiques, i les ràdios automàtiques de YouTube no es poden llegir.
- L'app no reprodueix música ni sap què sona: ho marca l'organitzador.

## Fitxers

- `index.html`: el joc
- `home.js`: pantalla inicial i creació de partides
- `playlist.js`: lectura i neteja de les llistes
- `room.js`: enllaços, claus i signatures

Per provar-la en local cal un servidor web, per exemple `python -m http.server`.

Feta amb l'ajuda de Claude.
