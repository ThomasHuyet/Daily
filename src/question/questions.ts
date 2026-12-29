import { diffDays, mondayOf, type Day } from '../lib/days'

/**
 * La question de la semaine (spec validée le 29/12/2026) : deux positions qui s'opposent vraiment.
 *
 * Règle : chaque position doit pouvoir convaincre, avec son meilleur argument. Textes d'origine ou
 * organisme public, ouverts et relus ; citation exacte et courte ; ni candidat, ni parti, ni sujet de
 * campagne. Thomas relit chaque question. Ajouter une question : à la fin de la liste.
 */
export interface Side {
  /** Auteur de la position ; absent quand elle n'est à personne en particulier. */
  who?: string
  /** « oui », « non », « si »… : la réponse à la question. */
  stance: string
  text: string
  /** La même position en une phrase, pour le message envoyé à un ami. */
  short: string
}

/** « Kant, non », ou « Non » si la position n'a pas d'auteur. */
export const sideTitle = ({ who, stance }: Side): string => (who ? `${who}, ${stance}` : stance.charAt(0).toUpperCase() + stance.slice(1))

export interface Question {
  id: string
  text: string
  sides: readonly [Side, Side]
  /** « Et toi ? » : ramène la question à la vie de celui qui lit. */
  you: string
  sources: readonly { name: string; url: string }[]
}

/** Lundi de la première question. */
const START: Day = '2026-12-28'

/** Question de la semaine de ce jour : la même sur tous les appareils, du lundi au dimanche. */
export function questionOfWeek(day: Day, list: readonly Question[] = QUESTIONS): Question | undefined {
  if (list.length === 0) return undefined
  const week = diffDays(START, mondayOf(day)) / 7
  return list[((week % list.length) + list.length) % list.length]
}

export const QUESTIONS: readonly Question[] = [
  {
    id: 'mentir',
    text: 'A-t-on le droit de mentir pour protéger un ami ?',
    sides: [
      { who: 'Kant', stance: 'non', text: 'Si une bonne raison suffit pour mentir, plus aucune parole ne tient, ni promesse ni contrat. Le mensonge généreux abîme la confiance de tous, pas seulement celle de l’assassin à qui tu mens.', short: 'si une bonne raison suffit pour mentir, plus aucune parole ne tient.' },
      { who: 'Benjamin Constant', stance: 'si', text: 'On ne doit la vérité qu’à ceux qui y ont droit. « Nul homme n’a droit à la vérité qui nuit à autrui. »', short: 'on ne doit la vérité qu’à ceux qui y ont droit.' },
    ],
    you: 'Ton ami te fait lire son roman et il est mauvais. Tu lui dis ?',
    sources: [
      { name: 'Extraits de Kant et de Constant, manuel Nathan', url: 'https://philosophie.nathan.fr/9782091727981/asset/129_ch4_texte_kant.pdf' },
    ],
  },
  {
    id: 'loi-injuste',
    text: 'Faut-il obéir à une loi injuste ?',
    sides: [
      { who: 'Socrate', stance: 'oui', text: 'Condamné à mort, il refuse de s’évader. « Crois-tu qu’un État puisse encore subsister […] quand les jugements rendus n’y ont aucune force ? » On peut convaincre la cité de changer, pas choisir les lois qui nous arrangent.', short: 'un État ne tient pas si chacun choisit les lois qui l’arrangent.' },
      { who: 'Thoreau', stance: 'non', text: 'Si la loi exige que tu sois l’instrument d’une injustice envers quelqu’un, « enfreins la loi ». Lui a fait de la prison pour un impôt refusé.', short: 'si la loi te rend complice d’une injustice, enfreins-la.' },
    ],
    you: 'Quelle règle as-tu déjà enfreinte en pensant avoir raison ?',
    sources: [
      { name: 'Platon, Criton, trad. Chambry', url: 'https://www.assas-universite.fr/sites/default/files/document/evenement/platon_criton_trad._chambry_prosopopee_des_lois.pdf' },
      { name: 'Thoreau, La Désobéissance civile (en anglais, traduit par nous)', url: 'https://gutenberg.org/files/71/71-h/71-h.htm' },
    ],
  },
  {
    id: 'ami-semblable',
    text: 'Un bon ami doit-il te ressembler ?',
    sides: [
      { who: 'Aristote', stance: 'oui', text: 'L’amitié la plus solide unit des gens de bien qui se ressemblent par leurs qualités. Chacun veut le bien de l’autre pour lui-même, pas pour ce qu’il en tire.', short: 'l’amitié la plus solide unit des gens de bien qui se ressemblent.' },
      { who: 'Nietzsche', stance: 'non', text: '« En son ami on doit voir son meilleur ennemi. » C’est quand tu luttes contre lui que tu es le plus près de son cœur.', short: 'en son ami, on doit voir son meilleur ennemi.' },
    ],
    you: 'Lequel de tes amis te contredit le plus, et qu’est-ce que tu lui dois ?',
    sources: [
      { name: 'Aristote, Éthique à Nicomaque, livre VIII (en anglais)', url: 'https://www.gutenberg.org/ebooks/8438' },
      { name: 'Nietzsche, Ainsi parlait Zarathoustra, « De l’ami », trad. Henri Albert', url: 'https://www.gutenberg.org/ebooks/5258' },
    ],
  },
  {
    id: 'vote',
    text: 'Faut-il rendre le vote obligatoire ?',
    sides: [
      { stance: 'oui', text: 'En Belgique, où il l’est, environ 90 % des électeurs votent. En 1893, l’obligation protégeait aussi les plus pauvres, que leur patron ne pouvait plus retenir au travail ce jour-là.', short: 'en Belgique, où il l’est, environ 90 % des électeurs votent.' },
      { stance: 'non', text: 'Voter est un droit, et on peut choisir de ne pas exercer un droit. L’obligation risque surtout d’ajouter des votes blancs ou nuls, et la Belgique n’applique presque jamais ses amendes.', short: 'voter est un droit, et on peut choisir de ne pas l’exercer.' },
    ],
    you: 'Si tu risquais 80 euros d’amende, voterais-tu mieux, ou seulement plus souvent ?',
    sources: [
      { name: 'Vie publique, fiche et podcast sur le vote', url: 'https://www.vie-publique.fr/fiches/23909-le-vote-est-il-un-devoir-le-vote-est-il-obligatoire' },
    ],
  },
  {
    id: 'colere',
    text: 'La colère est-elle utile ?',
    sides: [
      { who: 'Aristote', stance: 'oui', text: 'Se mettre en colère contre la bonne personne, au bon moment et pour une bonne raison mérite l’éloge. Ne jamais s’indigner est un défaut.', short: 'ne jamais s’indigner est un défaut.' },
      { who: 'Sénèque', stance: 'non', text: 'Elle frappe souvent l’innocent à la place du coupable et punit un mot de travers comme un crime. Le courage n’a pas besoin de l’aide d’un vice.', short: 'elle frappe souvent l’innocent à la place du coupable.' },
    ],
    you: 'Ta dernière colère a-t-elle réglé le problème, ou seulement soulagé ?',
    sources: [
      { name: 'Aristote, Éthique à Nicomaque, livre IV (en anglais)', url: 'https://www.gutenberg.org/ebooks/8438' },
      { name: 'Sénèque, De la colère (en anglais)', url: 'https://www.gutenberg.org/ebooks/56075' },
    ],
  },
  {
    id: 'idees-dangereuses',
    text: 'Faut-il laisser parler les idées dangereuses ?',
    sides: [
      { who: 'John Stuart Mill', stance: 'oui', text: 'Faire taire une opinion, c’est « voler l’humanité ». Si elle est juste, on perd une vérité. Si elle est fausse, on perd l’occasion de comprendre pourquoi.', short: 'faire taire une opinion, c’est voler l’humanité.' },
      { who: 'Voltaire', stance: 'pas toutes', text: '« Il faut […] que les hommes commencent par n’être pas fanatiques, pour mériter la tolérance. » Une erreur devient un crime quand elle trouble la société.', short: 'il faut n’être pas fanatique pour mériter la tolérance.' },
    ],
    you: 'Quelle opinion supportes-tu le moins d’entendre, et saurais-tu y répondre ?',
    sources: [
      { name: 'Mill, De la liberté (en anglais, traduit par nous)', url: 'https://www.gutenberg.org/ebooks/34901' },
      { name: 'Voltaire, Traité sur la tolérance', url: 'https://www.gutenberg.org/ebooks/42131' },
    ],
  },
  {
    id: 'amour-aveugle',
    text: 'L’amour rend-il aveugle ?',
    sides: [
      { who: 'Stendhal', stance: 'oui', text: 'Un rameau laissé dans une mine de sel ressort couvert de cristaux, et on ne reconnaît plus la branche. L’amoureux fait pareil : il se plaît à « orner de mille perfections » la personne aimée.', short: 'l’amoureux orne de mille perfections la personne aimée.' },
      { who: 'Un auteur inconnu du XVIIe siècle, longtemps pris pour Pascal', stance: 'non', text: 'L’amour et la raison sont une seule et même chose. L’amour pense vite et d’un seul côté, mais il pense.', short: 'l’amour et la raison sont une seule et même chose.' },
    ],
    you: 'Quel défaut as-tu vu dès le début, et choisi d’ignorer ?',
    sources: [
      { name: 'Stendhal, De l’amour', url: 'https://www.gutenberg.org/ebooks/60882' },
      { name: 'Passage du Discours sur les passions de l’amour', url: 'https://liberlocorumcommunium.blogspot.com/2021/08/love-and-reason-are-but-one-and-same.html' },
      { name: 'Débat sur son auteur (en anglais)', url: 'https://en.wikipedia.org/wiki/Discours_sur_les_passions_de_l%27amour' },
    ],
  },
  {
    id: 'travail',
    text: 'Le travail rend-il heureux ?',
    sides: [
      { who: 'Un personnage de Voltaire', stance: 'oui', text: '« Le travail éloigne de nous trois grands maux, l’ennui, le vice, et le besoin. »', short: 'il éloigne l’ennui, le vice et le besoin.' },
      { who: 'Paul Lafargue', stance: 'non', text: 'L’amour du travail est une « étrange folie » qui épuise ceux qui s’y livrent. Trois heures par jour suffiraient.', short: 'l’amour du travail est une étrange folie.' },
    ],
    you: 'Si ton salaire tombait sans travailler, que ferais-tu le lundi matin ?',
    sources: [
      { name: 'Voltaire, Candide', url: 'https://www.gutenberg.org/ebooks/4650' },
      { name: 'Lafargue, Le Droit à la paresse', url: 'https://www.gutenberg.org/ebooks/77029' },
    ],
  },
  {
    id: 'voyager',
    text: 'Voyager rend-il plus ouvert ?',
    sides: [
      { who: 'Montaigne', stance: 'oui', text: 'Il faut voyager jeune, pour « frotter et limer notre cervelle contre celle d’autrui ».', short: 'il faut frotter sa cervelle contre celle d’autrui.' },
      { who: 'Emerson', stance: 'non', text: '« Le voyage est le paradis des sots. » On se réveille à Naples avec le même soi triste qu’on voulait fuir.', short: 'on se réveille à Naples avec le même soi qu’on voulait fuir.' },
    ],
    you: 'Quel voyage t’a changé, et lequel t’a seulement dépaysé ?',
    sources: [
      { name: 'Montaigne, Essais, volume I', url: 'https://www.gutenberg.org/ebooks/48529' },
      { name: 'Emerson, essai sur la confiance en soi (en anglais, traduit par nous)', url: 'https://www.gutenberg.org/ebooks/16643' },
    ],
  },
  {
    id: 'tyran',
    text: 'Un peuple soumis est-il responsable de son tyran ?',
    sides: [
      { who: 'La Boétie', stance: 'oui', text: 'Le tyran ne tient que parce qu’on le soutient. « Soyez résolus de ne servir plus, et vous voilà libres. »', short: 'le tyran ne tient que parce qu’on le soutient.' },
      { who: 'Rousseau', stance: 'non', text: '« Céder à la force est un acte de nécessité, non de volonté. » Obéir sous la menace n’est pas consentir.', short: 'obéir sous la menace n’est pas consentir.' },
    ],
    you: 'Quand as-tu suivi un groupe alors que tu n’étais pas d’accord ?',
    sources: [
      { name: 'La Boétie, La Servitude volontaire', url: 'https://www.gutenberg.org/ebooks/62051' },
      { name: 'Rousseau, Du contrat social (en anglais)', url: 'https://www.gutenberg.org/ebooks/46333' },
    ],
  },
  {
    id: 'decision',
    text: 'Faut-il tenir une décision quand on doute ?',
    sides: [
      { who: 'Descartes', stance: 'oui', text: 'Perdu en forêt, mieux vaut marcher tout droit que tourner en rond. Même choisie au hasard, une direction finit par te sortir de là.', short: 'perdu en forêt, mieux vaut marcher tout droit que tourner en rond.' },
      { who: 'Emerson', stance: 'non', text: '« Une cohérence stupide est le démon des petits esprits. » Dis ce que tu penses aujourd’hui, et demain ce que tu penseras demain.', short: 'une cohérence stupide est le démon des petits esprits.' },
    ],
    you: 'Quelle décision gardes-tu surtout pour ne pas te contredire ?',
    sources: [
      { name: 'Descartes, Discours de la méthode, troisième partie', url: 'https://www.gutenberg.org/ebooks/13846' },
      { name: 'Emerson, essai sur la confiance en soi (en anglais, traduit par nous)', url: 'https://www.gutenberg.org/ebooks/16643' },
    ],
  },
  {
    id: 'se-contenter',
    text: 'Faut-il se contenter de ce qu’on a ?',
    sides: [
      { who: 'Épictète', stance: 'oui', text: 'Ne demande pas que les choses arrivent comme tu le veux. Veuille qu’elles arrivent comme elles arrivent, et tu vivras bien.', short: 'veuille que les choses arrivent comme elles arrivent.' },
      { who: 'John Stuart Mill', stance: 'non', text: '« Mieux vaut être Socrate insatisfait qu’un imbécile satisfait. » Un être qui voit plus loin est plus difficile à combler, et il ne voudrait pas échanger sa place.', short: 'mieux vaut être Socrate insatisfait qu’un imbécile satisfait.' },
    ],
    you: 'Qu’est-ce qui te manque vraiment, et qu’est-ce que tu veux seulement parce que d’autres l’ont ?',
    sources: [
      { name: 'Épictète, Manuel (en anglais, traduit par nous)', url: 'https://www.gutenberg.org/ebooks/45109' },
      { name: 'Mill, L’Utilitarisme (en anglais, traduit par nous)', url: 'https://www.gutenberg.org/ebooks/11224' },
    ],
  },
]
