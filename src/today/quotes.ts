/**
 * Citations du jour. Chaque texte a été retrouvé mot à mot dans l'édition en lien.
 * Seules la ponctuation et la typographie sont adaptées ; « … » marque une phrase coupée,
 * « / » un retour à la ligne dans un vers.
 *
 * Règle (spec) : auteur mort depuis plus de 100 ans, et traducteur aussi ; au plus
 * 5 citations par auteur. Choix : des phrases qui aident à passer la journée (humour,
 * courage, amitié, plaisir de vivre) ; pas de satire ni de maxime sombre. Ajouter une citation : à la fin de la liste, avec sa source.
 */
export interface Quote {
  text: string
  author: string
  /** Année de mort (négative avant notre ère), pour vérifier la règle du domaine public. */
  died: number
  work: string
  /** Traducteur, ou précision sur le texte. */
  translation?: string
  url: string
}

export const QUOTES: readonly Quote[] = [
  { text: '… le plus fort et le plus pénible est de donner ; que coûte-t-il d’y ajouter un sourire ?', author: 'Jean de La Bruyère', died: 1696, work: 'Les Caractères', url: 'https://www.gutenberg.org/ebooks/17980' },
  { text: 'Ce n’est pas assez d’avoir l’esprit bon, mais le principal est de l’appliquer bien.', author: 'René Descartes', died: 1650, work: 'Discours de la méthode', url: 'https://www.gutenberg.org/ebooks/13846' },
  { text: 'Je me presse de rire de tout, de peur d’être obligé d’en pleurer.', author: 'Beaumarchais', died: 1799, work: 'Le Barbier de Séville', url: 'https://www.gutenberg.org/ebooks/36826' },
  { text: 'Aide-toi, le Ciel t’aidera.', author: 'Jean de La Fontaine', died: 1695, work: 'Fables', url: 'https://www.gutenberg.org/ebooks/56327' },
  { text: 'Il ne suffit pas de savoir, il faut vouloir ; il ne suffit pas de vouloir, il faut faire.', author: 'Goethe', died: 1832, work: 'Pensées, à la suite des Affinités électives', translation: 'trad. Aloïse de Carlowitz', url: 'https://www.gutenberg.org/ebooks/10604' },
  { text: 'C’est bête de ne pas vivre porte à porte avec ceux qu’on aime.', author: 'George Sand', died: 1876, work: 'Correspondance, tome V', url: 'https://www.gutenberg.org/ebooks/13839' },
  { text: 'Nous avons plus de force que de volonté…', author: 'La Rochefoucauld', died: 1680, work: 'Maximes', url: 'https://www.gutenberg.org/ebooks/14913' },
  { text: 'Il faut manger pour vivre, et non pas vivre pour manger.', author: 'Molière', died: 1673, work: 'L’Avare', url: 'https://www.gutenberg.org/ebooks/6318' },
  { text: 'C’est bien plus beau lorsque c’est inutile !', author: 'Edmond Rostand', died: 1918, work: 'Cyrano de Bergerac', url: 'https://www.gutenberg.org/ebooks/1256' },
  { text: 'Les vrais voyageurs sont ceux-là seuls qui partent / Pour partir…', author: 'Charles Baudelaire', died: 1867, work: 'Les Fleurs du mal', url: 'https://www.gutenberg.org/ebooks/6099' },
  { text: 'Ce que l’on ne désire pas qui nous soit fait, il ne faut pas le faire aux autres.', author: 'Confucius', died: -479, work: 'Les Quatre Livres', translation: 'trad. Guillaume Pauthier', url: 'https://www.gutenberg.org/ebooks/44958' },
  { text: 'Le bonheur n’est pas chose aisée. Il est très difficile de le trouver en nous, et impossible de le trouver ailleurs.', author: 'Chamfort', died: 1794, work: 'Caractères et anecdotes', url: 'https://www.gutenberg.org/ebooks/42695' },
  { text: 'Est-ce que l’on sait où l’on va ?', author: 'Denis Diderot', died: 1784, work: 'Jacques le Fataliste', url: 'https://www.gutenberg.org/ebooks/39976' },
  { text: '… tant que son cœur bat, tant que sa chair palpite, je n’admets pas qu’un être doué de volonté laisse en lui place au désespoir.', author: 'Jules Verne', died: 1905, work: 'Voyage au centre de la Terre', url: 'https://www.gutenberg.org/ebooks/4791' },
  { text: 'Aidons-nous mutuellement, / La charge des malheurs en sera plus légère…', author: 'Florian', died: 1794, work: 'Fables, « L’Aveugle et le Paralytique »', url: 'https://www.gutenberg.org/ebooks/58251' },
  { text: 'Ce n’est rien de mourir ; c’est affreux de ne pas vivre.', author: 'Victor Hugo', died: 1885, work: 'Les Misérables, tome V', url: 'https://www.gutenberg.org/ebooks/17519' },
  { text: 'Homme libre, toujours tu chériras la mer !', author: 'Charles Baudelaire', died: 1867, work: 'Les Fleurs du mal', url: 'https://www.gutenberg.org/ebooks/6099' },
  { text: 'On n’est pas plus vieux à soixante et dix ans qu’à trente, quand on a conservé l’intelligence, le cœur et la volonté.', author: 'George Sand', died: 1876, work: 'Correspondance, tome V', url: 'https://www.gutenberg.org/ebooks/13839' },
  { text: 'La lecture de tous les bons livres est comme une conversation avec les plus honnêtes gens des siècles passés…', author: 'René Descartes', died: 1650, work: 'Discours de la méthode', url: 'https://www.gutenberg.org/ebooks/13846' },
  { text: 'Le travail éloigne de nous trois grands maux, l’ennui, le vice, et le besoin.', author: 'Voltaire', died: 1778, work: 'Candide', url: 'https://www.gutenberg.org/ebooks/4650' },
  { text: 'Il faut savoir faire les sottises que nous demande notre caractère.', author: 'Chamfort', died: 1794, work: 'Maximes et pensées', url: 'https://www.gutenberg.org/ebooks/42377' },
  { text: 'On est souvent trompé en amour, souvent blessé et souvent malheureux ; mais on aime…', author: 'Alfred de Musset', died: 1857, work: 'On ne badine pas avec l’amour', url: 'https://www.gutenberg.org/ebooks/20246' },
  { text: 'La découverte d’un mets nouveau fait plus pour le bonheur du genre humain que la découverte d’une étoile.', author: 'Jean Anthelme Brillat-Savarin', died: 1826, work: 'Physiologie du goût', url: 'https://www.gutenberg.org/ebooks/22741' },
  { text: 'La persévérance est au courage ce que la roue est au levier ; c’est le renouvellement perpétuel du point d’appui.', author: 'Victor Hugo', died: 1885, work: 'Les Travailleurs de la mer', url: 'https://www.gutenberg.org/ebooks/79659' },
  { text: 'On a souvent besoin d’un plus petit que soi.', author: 'Jean de La Fontaine', died: 1695, work: 'Fables', url: 'https://www.gutenberg.org/ebooks/17942' },
  { text: 'Convier quelqu’un, c’est se charger de son bonheur pendant tout le temps qu’il est sous notre toit.', author: 'Jean Anthelme Brillat-Savarin', died: 1826, work: 'Physiologie du goût', url: 'https://www.gutenberg.org/ebooks/22741' },
  { text: 'En fait de sentiments, ce qui peut être évalué n’a pas de valeur.', author: 'Chamfort', died: 1794, work: 'Maximes et pensées', url: 'https://www.gutenberg.org/ebooks/42377' },
  { text: 'La science, mon garçon, est faite d’erreurs, mais d’erreurs qu’il est bon de commettre, car elles mènent peu à peu à la vérité.', author: 'Jules Verne', died: 1905, work: 'Voyage au centre de la Terre', url: 'https://www.gutenberg.org/ebooks/4791' },
  { text: 'La liberté, Sancho, est un des dons les plus précieux que le ciel ait faits aux hommes.', author: 'Miguel de Cervantes', died: 1616, work: 'Don Quichotte, tome II', translation: 'trad. Louis Viardot', url: 'https://www.gutenberg.org/ebooks/16067' },
  { text: 'Mon métier et mon art, c’est vivre.', author: 'Montaigne', died: 1592, work: 'Essais, livre II', translation: 'orthographe modernisée', url: 'https://www.gutenberg.org/ebooks/48529' },
  { text: '… une existence se mesure non pas à sa durée, mais à la joie et aux tendresses qui l’ont remplie.', author: 'George Sand', died: 1876, work: 'Correspondance, tome V', url: 'https://www.gutenberg.org/ebooks/13839' },
  { text: 'Chacun est fils de ses œuvres.', author: 'Miguel de Cervantes', died: 1616, work: 'Don Quichotte, tome I', translation: 'trad. Louis Viardot', url: 'https://www.gutenberg.org/ebooks/16066' },
  { text: 'Il faut cultiver notre jardin.', author: 'Voltaire', died: 1778, work: 'Candide', url: 'https://www.gutenberg.org/ebooks/4650' },
  { text: 'La plus perdue de toutes les journées est celle où l’on n’a pas ri.', author: 'Chamfort', died: 1794, work: 'Maximes et pensées', url: 'https://www.gutenberg.org/ebooks/42377' },
  { text: 'Je sais l’art d’évoquer les minutes heureuses…', author: 'Charles Baudelaire', died: 1867, work: 'Les Fleurs du mal, « Le Balcon »', url: 'https://www.gutenberg.org/ebooks/6099' },
  { text: 'L’Ironie et la Pitié sont deux bonnes conseillères ; l’une, en souriant, nous rend la vie aimable ; l’autre, qui pleure, nous la rend sacrée.', author: 'Anatole France', died: 1924, work: 'Le Jardin d’Épicure', url: 'https://www.gutenberg.org/ebooks/5147' },
  { text: 'Un ami joyeux est une chaise roulante pour le chemin de la vie.', author: 'Goethe', died: 1832, work: 'Pensées, à la suite des Affinités électives', translation: 'trad. Aloïse de Carlowitz', url: 'https://www.gutenberg.org/ebooks/10604' },
  { text: 'La mer est tout ! Elle couvre les sept dixièmes du globe terrestre. Son souffle est pur et sain.', author: 'Jules Verne', died: 1905, work: 'Vingt mille lieues sous les mers', url: 'https://www.gutenberg.org/ebooks/5097' },
  { text: 'Patience et longueur de temps / Font plus que force ni que rage.', author: 'Jean de La Fontaine', died: 1695, work: 'Fables', url: 'https://www.gutenberg.org/ebooks/17942' },
  { text: 'Quand une porte se ferme, une autre s’ouvre.', author: 'Miguel de Cervantes', died: 1616, work: 'Don Quichotte, tome I', translation: 'trad. Louis Viardot', url: 'https://www.gutenberg.org/ebooks/16066' },
  { text: 'La vie, voyez-vous, ça n’est jamais si bon ni si mauvais qu’on croit.', author: 'Guy de Maupassant', died: 1893, work: 'Une vie', url: 'https://www.gutenberg.org/ebooks/17457' },
  { text: 'Ne pas monter bien haut, peut-être, mais tout seul !', author: 'Edmond Rostand', died: 1918, work: 'Cyrano de Bergerac', url: 'https://www.gutenberg.org/ebooks/1256' },
  { text: 'On n’est jamais si heureux ni si malheureux qu’on s’imagine.', author: 'La Rochefoucauld', died: 1680, work: 'Maximes', url: 'https://www.gutenberg.org/ebooks/14913' },
  { text: 'Qu’un ami véritable est une douce chose !', author: 'Jean de La Fontaine', died: 1695, work: 'Fables', url: 'https://www.gutenberg.org/ebooks/56327' },
  { text: 'Il n’y a guère au monde un plus bel excès que celui de la reconnaissance.', author: 'Jean de La Bruyère', died: 1696, work: 'Les Caractères', url: 'https://www.gutenberg.org/ebooks/17980' },
  { text: 'Il faut de l’inutile dans le bonheur.', author: 'Victor Hugo', died: 1885, work: 'Les Misérables, tome V', url: 'https://www.gutenberg.org/ebooks/17519' },
  { text: 'Le seul véritable voyage, le seul bain de Jouvence, ce ne serait pas d’aller vers de nouveaux paysages, mais d’avoir d’autres yeux…', author: 'Marcel Proust', died: 1922, work: 'La Prisonnière', url: 'https://www.gutenberg.org/ebooks/60720' },
  { text: 'C’est une grande folie de vouloir être sage tout seul.', author: 'La Rochefoucauld', died: 1680, work: 'Maximes', url: 'https://www.gutenberg.org/ebooks/14913' },
  { text: 'Le fou se croit sage ; mais le sage sait qu’il n’est qu’un fou.', author: 'William Shakespeare', died: 1616, work: 'Comme il vous plaira', translation: 'trad. François Guizot', url: 'https://www.gutenberg.org/ebooks/18162' },
  { text: 'Le rire, c’est le soleil ; il chasse l’hiver du visage humain.', author: 'Victor Hugo', died: 1885, work: 'Les Misérables, tome II', url: 'https://www.gutenberg.org/ebooks/17493' },
  { text: 'La plus expresse marque de la sagesse, c’est une éjouissance constante…', author: 'Montaigne', died: 1592, work: 'Essais, livre I', translation: 'orthographe modernisée', url: 'https://www.gutenberg.org/ebooks/48529' },
  { text: 'Le bonheur le plus vif, ici-bas, c’est créer.', author: 'Jules Michelet', died: 1874, work: 'Nos fils', url: 'https://www.gutenberg.org/ebooks/41969' },
  { text: 'Rien ne sert de courir ; il faut partir à point…', author: 'Jean de La Fontaine', died: 1695, work: 'Fables', url: 'https://www.gutenberg.org/ebooks/56327' },
  { text: 'Qui vit sans folie n’est pas si sage qu’il croit.', author: 'La Rochefoucauld', died: 1680, work: 'Maximes', url: 'https://www.gutenberg.org/ebooks/14913' },
  { text: 'Il faut rire avant que d’être heureux, de peur de mourir sans avoir ri.', author: 'Jean de La Bruyère', died: 1696, work: 'Les Caractères', url: 'https://www.gutenberg.org/ebooks/17980' },
  { text: 'Quand l’arc-en-ciel se maintient pendant un quart d’heure seulement, personne ne le regarde plus.', author: 'Goethe', died: 1832, work: 'Pensées, à la suite des Affinités électives', translation: 'trad. Aloïse de Carlowitz', url: 'https://www.gutenberg.org/ebooks/10604' },
  { text: 'Le suprême bonheur de la vie, c’est la conviction qu’on est aimé…', author: 'Victor Hugo', died: 1885, work: 'Les Misérables, tome I', url: 'https://www.gutenberg.org/ebooks/17489' },
  { text: 'Il n’y a pour l’homme que trois événements : naître, vivre et mourir. Il ne se sent pas naître, il souffre à mourir, et il oublie de vivre.', author: 'Jean de La Bruyère', died: 1696, work: 'Les Caractères', url: 'https://www.gutenberg.org/ebooks/17980' },
  { text: 'Le ciel est, par-dessus le toit, / Si bleu, si calme !', author: 'Paul Verlaine', died: 1896, work: 'Sagesse', url: 'https://www.gutenberg.org/ebooks/15112' },
  { text: 'Tout comprendre rend très-indulgent, et sentir profondément inspire une grande bonté.', author: 'Germaine de Staël', died: 1817, work: 'Corinne ou l’Italie', url: 'https://www.gutenberg.org/ebooks/60810' },
  { text: 'La pluie ennuie aujourd’hui : le beau temps viendra demain.', author: 'Jules Michelet', died: 1874, work: 'L’Oiseau', url: 'https://www.gutenberg.org/ebooks/28568' },
]
