/*
 * ALIBI — all player-facing text lives here. Edit freely; no code knowledge needed.
 *
 * Source for every "exhibit" and "drawer": Jeff Hayton, "Beyond Good and Evil: Nazis and the
 * Supernatural in Video Games", in Revisiting the "Nazi Occult" (eds. Monica Black & Eric Kurlander,
 * Camden House). Page numbers below are the book's pagination (pp. 248-265).
 * Rule: paraphrase, never block-quote. Direct quotes stay under ~15 words and are in “quotes”.
 * Rule: no invented testimony, no fabricated "records". Act III shows absence, not reenactment.
 */

export const SCRIPT = {
  title: {
    name: 'ALIBI',
    sub: 'a pulp shooter in three acts',
    tagline: 'The monsters were doing a lot of work.',
    note: 'Contains stylised pulp violence against fictional occult enemies. Genocide is discussed in text; no atrocity is depicted. No Nazi symbols appear in this game.',
    credit: 'Built on research from Jeff Hayton, “Beyond Good and Evil: Nazis and the Supernatural in Video Games.”',
    controls: [
      ['W A S D', 'move'], ['Mouse / ← ↑ → ↓', 'look'], ['Click / Space', 'fire'],
      ['F', 'medallion'], ['E', 'use / read'], ['Shift', 'run'], ['M', 'sound'],
    ],
  },

  act1: {
    card: { kicker: 'ACT I', title: 'THE CRUSADE', sub: 'Schloss Ravenmoor, 1943. The Reich has found something older than the war.' },
    contact: [
      ['CONTACT', 'Agent Vance. The Reich’s occult division has woken something under Ravenmoor.'],
      ['CONTACT', 'Take the medallion. Where its light falls, they come apart like ash.'],
      ['CONTACT', 'Seal the Black Sun Gate. And don’t stop to wonder who they were.'],
    ],
    objectives: ['Cross the courtyard', 'Clear the Hall', 'Seal the Black Sun Gate'],
    hallEnter: ['VANCE', 'Torches. Thunder. Mutants. Right on schedule.'],
    gateLocked: 'The Gate shields itself. Clear the guards.',
    gatePrompt: 'E · Seal the Gate',
    checkpoint: 'Checkpoint',
    medallionReady: 'F · Medallion',
  },

  act2: {
    card: { kicker: 'ACT II', title: 'THE FRAYING', sub: 'The same hall. Take the pieces out, one at a time.' },
    objective: (n) => `Read the exhibits (${n}/5)`,
    objectiveDone: 'Leave through the door',
    noTarget: 'Nothing to dust.',
    first: ['VANCE', 'The light’s gone cold. They’re just… standing there.'],
    read: 'E · Read',
    exhibits: [
      {
        id: 'monster', kicker: 'EXHIBIT 1 / 5', title: 'THE MONSTER',
        body: 'In game after game the Nazi body is the proof of evil: Tesla coils, grafted metal, mutants, “super soldiers.” Corrupt the flesh and no one has to describe the choices of ordinary people. Moral blackness is rendered as wiring.',
        cite: 'Hayton, pp. 256–257', after: 'The coils go dark. The men are still standing here.',
      },
      {
        id: 'castle', kicker: 'EXHIBIT 2 / 5', title: 'THE CASTLE',
        body: 'Because strict laws ban swastikas and Nazi signs in public in Germany, Russia and elsewhere, games substitute occult imagery. Castles modelled on Himmler’s Wewelsburg, storms, Gothic dark: the atmosphere reinforces the link between Nazism and the supernatural.',
        cite: 'Hayton, p. 259', after: 'The storm stops. The torches go out.',
      },
      {
        id: 'gate', kicker: 'EXHIBIT 3 / 5', title: 'THE GATE',
        body: 'The wonder weapon, the portal to another dimension, the forbidden knowledge the Nazis must be stopped from exploiting. It looks like technology but is really unnatural knowledge. The occult “explains” Nazism, and the historic evil shifts from genocide to the supernatural.',
        cite: 'Hayton, pp. 250, 259–260', after: 'The Gate was never the point. It closes.',
      },
      {
        id: 'ally', kicker: 'EXHIBIT 4 / 5', title: 'THE GOOD GERMAN',
        body: 'Nearly every game has a friendly “opposition” — the Kreisau Circle, a nameless Resistance — made of NPCs who cannot die; bullets pass through them. The binary underwrites the game’s moral order, though real German resistance groups were small and largely aristocratic nationalists.',
        cite: 'Hayton, p. 258', after: 'The silhouette fades.',
      },
      {
        id: 'reload', kicker: 'EXHIBIT 5 / 5', title: 'THE RELOAD',
        body: 'In a shooter you cannot lose. Die, and you reload. Enemies fall by the hundreds. That immortality, plus an endless, irredeemable enemy, is what lets mass slaughter feel righteous. The crusade needs its monsters.',
        cite: 'Hayton, p. 254', after: 'The checkpoint cracks. Nothing here will reload.',
      },
    ],
    doorOpen: 'The door at the end of the hall is open.',
  },

  act3: {
    card: { kicker: 'ACT III', title: 'THE LEDGER', sub: 'There is no enemy here.' },
    objective: (n) => `Read the drawers (${n}/5)`,
    objectiveDone: 'Take the exit',
    read: 'E · Open drawer',
    drawers: [
      {
        id: 'missing', kicker: 'DRAWER 1 / 5', title: 'WHAT IS MISSING',
        body: 'Perhaps the most troubling observation: the almost complete absence of the Holocaust from these games, even though the crime of genocide is the very thing that justifies the shooting. The games need the Nazis to be evil. They will not say why.',
        cite: 'Hayton, p. 260',
      },
      {
        id: 'winnable', kicker: 'DRAWER 2 / 5', title: 'A GAME HAS TO BE WINNABLE',
        body: 'Games are meant to be won. For the Jews of Europe between 1933 and 1945, life was “unwinnable”: there were no victors, only survivors. That is one reason shooters tend to begin after 1942, once the tide has turned. An unwinnable game is an unplayable game.',
        cite: 'Hayton, pp. 261–262',
      },
      {
        id: 'teller', kicker: 'DRAWER 3 / 5', title: 'WHO IS LEFT TO TELL IT',
        body: 'Almost no mainstream game shows the Holocaust. The few that do, Hayton notes, are a tiny neo-Nazi subculture, made as hate. He warns of leaving the subject to them: they gain control of the terms of debate, and of the past.',
        cite: 'Hayton, pp. 262–265',
      },
      {
        id: 'consequence', kicker: 'DRAWER 4 / 5', title: 'THE CONSEQUENCE',
        body: 'Even those hateful games, Hayton writes, point to “a single fundamental truth: Nazi evil is a consequence of the Holocaust.” Not of a portal. Not of a serum. Not of a curse.',
        cite: 'Hayton, p. 263',
      },
      {
        id: 'understanding', kicker: 'DRAWER 5 / 5', title: 'UNDERSTANDING IS NOT CONDONING',
        body: 'Whoever fights monsters, Nietzsche warned, should take care not to become one. Hayton answers that explaining does not mean excusing. By letting the occult “account” for Nazism, games remove the complexity of why it attracted so many — and the need to look closer at ourselves.',
        cite: 'Hayton, pp. 263–265',
      },
    ],
    exitOpen: 'The exit is unlocked.',
    lectern: 'E · Read',
  },

  end: {
    kicker: 'END',
    title: 'There was no Gate.',
    body: [
      'Nothing came from another world. It was done by people, to people.',
      'A game cannot win that back. It can stop pretending the monsters did it.',
    ],
    sourcesHead: 'Read further',
    sources: [
      'Jeff Hayton, “Beyond Good and Evil: Nazis and the Supernatural in Video Games,” in Revisiting the “Nazi Occult,” eds. Monica Black & Eric Kurlander (Camden House).',
      'Christopher R. Browning, Ordinary Men: Reserve Police Battalion 101 and the Final Solution in Poland (HarperPerennial, 1998).',
      'Henry Friedlander, The Origins of Nazi Genocide (University of North Carolina Press, 1995).',
      'Robert Jay Lifton, The Nazi Doctors (Basic Books, 2000).',
      'Nicholas Goodrick-Clarke, Black Sun: Aryan Cults, Esoteric Nazism and the Politics of Identity (NYU Press, 2002).',
      'Wolfram Wette, The Wehrmacht: History, Myth, Reality (Harvard University Press, 2006).',
      'Ronald Smelser & Edward Davies, The Myth of the Eastern Front (Cambridge University Press, 2008).',
      'Susan Sontag, “Fascinating Fascism,” in Under the Sign of Saturn (Farrar, Straus and Giroux, 1980).',
      'Andrew Tudor, Monsters and Mad Scientists: A Cultural History of the Horror Movie (Blackwell, 1989).',
    ],
    back: 'Walk back',
    again: 'Begin again',
  },
};
