/**
 * Table 14.1 : événements personnels de la phase d'hiver (Livre du joueur p. 222–227).
 * Textes reformulés en bref ; effets en données, appliqués par des boutons dans l'assistant.
 *
 * Clés testées : « trait.<id>.left|right », « passion:<motif> » (passion de la fiche dont le nom
 * commence par le motif), « honor ».
 * Question (q) : posée au joueur après le résultat, pour qu'il raconte (écrite par Claude) ; elle part dans la chronique.
 * Effets : glory (nombre ou « app », « app2 », « app3 », « honor2 »), pounds, honor, passion
 * ({ match, delta, all }), check (liste de clés à cocher), duel, test ({ key, mod, success, failure }),
 * wound (formule, avec Affaibli), training (points en plus), skipTraining, conception (« sure » ou
 * modificateur), pair (test d'une paire de traits : effets selon le côté qui l'emporte), note.
 */

/** Motifs de passion (début du nom, sans accents ni casse). */
export const PASSION_MATCH = {
  homage: ["hommage", "allegeance"],
  loveFamily: ["amour (famille)"],
  loveSpouse: ["amour (conjoint", "amour (epou"],
  devotion: ["devotion"],
  hospitality: ["hospitalite"],
  station: ["rang"],
  hate: ["haine"],
  loyaltyKing: ["loyaute (roi"],
  loyaltyCompanions: ["loyaute (compagnons"]
};

const duel = { duel: true };

export const WINTER_EVENTS = [
  { roll: 1, options: ["trait.chaste.left", "trait.chaste.right"], outcomes: {
    "trait.chaste.left": {
      critical: { text: "Vous résistez à un(e) courtisan(e) venu(e) éprouver votre vertu.", q: "Qui vous a envoyé ce(tte) courtisan(e), et pour quelle raison voulait-on éprouver votre vertu ?", effects: [{ glory: "app" }] },
      success: { text: "Vous acceptez les flatteries de la cour sans les encourager.", q: "Quel compliment de la cour vous a le plus touché, sans vous faire céder ?" },
      failure: { text: "Votre empressement fait jaser.", q: "Qui fait jaser à votre sujet, et que raconte-t-on ?", effects: [{ honor: -1 }] },
      fumble: { text: "Surpris en galante compagnie : prétendez-vous à un enchantement (cochez Trompeur, −1 Honneur) ou assumez-vous ? Une querelle de famille menace.", q: "Avec qui vous a-t-on surpris, et qu'avez-vous choisi de dire ?", effects: [{ check: ["trait.honest.right"] }, { honor: -1 }] }
    },
    "trait.chaste.right": {
      critical: { text: "Si vous le souhaitez et si c'est possible, un enfant est conçu cette année.", q: "Avec qui cet enfant serait-il conçu, et la chose doit-elle rester secrète ?", effects: [{ conception: "sure" }] },
      success: { text: "Un enfant peut être conçu cette année… mais la paternité pourrait être discutée.", q: "Qui pourrait douter de la paternité de cet enfant, et pourquoi ?", effects: [{ conception: "sure" }] },
      failure: { text: "Les tests de conception de l'année subissent −1.", q: "Qu'est-ce qui vous a tenu éloigné du lit conjugal cette année ?", effects: [{ conception: -1 }] },
      fumble: { text: "Vous éconduisez rudement un(e) soupirant(e) : marié, −1 en Amour (Conjoint) ou (Famille) ; sinon le MJ peut créer une Haine contre vous.", q: "Qui avez-vous éconduit si rudement, et qui en a été témoin ?", effects: [{ passion: { match: "loveSpouse", fallback: "loveFamily", delta: -1 } }] }
    }
  } },
  { roll: 2, options: ["trait.energetic.left"], outcomes: {
    "trait.energetic.left": {
      critical: { text: "Votre zèle est un exemple : 2 points de compétence en plus à l'étape Formation.", q: "À quoi votre chevalier a-t-il consacré ses longues journées d'hiver ?", effects: [{ training: 2 }] },
      success: { text: "Vous travaillez dur tout l'hiver.", q: "Quelle tâche de l'hiver vous a coûté le plus d'efforts ?" },
      failure: { text: "Votre paresse vous coûte 1 point dans une compétence de votre choix.", q: "Quelle occupation agréable vous a détourné de l'exercice ?", effects: [{ note: "skillLoss" }] },
      fumble: { text: "Oisiveté complète : pas de Formation ni d'entraînement cette année.", q: "Qu'a-t-on dit de vous en vous voyant ne rien faire de tout l'hiver ?", effects: [{ skipTraining: true }] }
    }
  } },
  { roll: 3, options: ["trait.forgiving.left", "trait.forgiving.right"], outcomes: {
    "trait.forgiving.left": {
      critical: { text: "Vous tournez la page : −1 à toutes vos Haines.", q: "Quelle vieille rancune avez-vous enfin laissée derrière vous ?", effects: [{ passion: { match: "hate", delta: -1, all: true } }] },
      success: { text: "Vous changez en plaisanterie une insulte involontaire.", q: "Qui vous a offensé sans le vouloir, et quelle plaisanterie a tout arrangé ?" },
      failure: { text: "Offensé, vous demandez réparation à un rival : duel.", q: "Quel rival vous a offensé, et quelle était l'offense ?", effects: [duel] },
      fumble: { text: "Vous ruminez contre vos ennemis : cochez toutes vos Haines (ou créez-en une).", q: "Quel ennemi occupe vos pensées pendant les nuits d'hiver ?", effects: [{ check: ["passion:hate*"] }] }
    },
    "trait.forgiving.right": {
      critical: { text: "Vous ruminez contre vos ennemis : cochez toutes vos Haines (ou créez-en une).", q: "Quel ennemi occupe vos pensées pendant les nuits d'hiver ?", effects: [{ check: ["passion:hate*"] }] },
      success: { text: "Offensé, vous demandez réparation à un rival : duel.", q: "Quel rival vous a offensé, et quelle était l'offense ?", effects: [duel] },
      failure: { text: "Vous pardonnez une insulte involontaire.", q: "Qui vous a offensé sans le vouloir, et pourquoi lui avez-vous pardonné ?" },
      fumble: { text: "À quoi bon tant de colère ? −1 à toutes vos Haines.", q: "Qu'est-ce qui, cet hiver, vous a fait douter de vos haines ?", effects: [{ passion: { match: "hate", delta: -1, all: true } }] }
    }
  } },
  { roll: 4, options: ["trait.generous.left"], outcomes: {
    "trait.generous.left": {
      critical: { text: "Don de 2 £ aux œuvres ; les paysans vous en savent gré.", q: "À quelle œuvre avez-vous donné, et qui est venu vous remercier ?", effects: [{ pounds: -2 }, { check: ["skill.folklore"] }] },
      success: { text: "Don de 1 £ aux pauvres.", q: "Quel pauvre a reçu votre aumône, et que vous a-t-il dit ?", effects: [{ pounds: -1 }] },
      failure: { text: "Vous extorquez 1 £ aux paysans.", q: "Quel prétexte avez-vous donné pour prendre cet argent à vos paysans ?", effects: [{ pounds: 1 }, { check: ["passion:station"] }] },
      fumble: { text: "Vous extorquez 2 £ aux paysans : +1 en Rang.", q: "Qui, parmi vos paysans, n'oubliera pas ce que vous lui avez pris ?", effects: [{ pounds: 2 }, { passion: { match: "station", delta: 1 } }, { check: ["passion:station"] }] }
    }
  } },
  { roll: 5, options: ["trait.honest.left", "trait.honest.right"], outcomes: {
    "trait.honest.left": {
      critical: { text: "Vous refusez de témoigner faussement contre un rival : il vous doit une faveur F1D6.", q: "Qui voulait vous faire mentir contre ce rival, et que vous a-t-on promis ?", effects: [{ note: "favor" }] },
      success: { text: "Vous tenez votre opinion, même contre votre seigneur.", q: "Sur quelle question avez-vous tenu tête à votre seigneur ?" },
      failure: { text: "Vous mentez pour vous tirer d'affaire.", q: "De quelle mauvaise passe un mensonge vous a-t-il tiré ?" },
      fumble: { text: "Pris en flagrant délit de mensonge.", q: "Quel mensonge a-t-on découvert, et devant qui ?", effects: [{ honor: -1 }] }
    },
    "trait.honest.right": {
      critical: { text: "Faux témoignage dans un litige foncier : la parcelle (1 £) est à vous, une querelle de famille éclate.", q: "Contre qui avez-vous menti, et qui, dans sa famille, ne vous le pardonnera pas ?", effects: [{ note: "land" }] },
      success: { text: "Vos récits fabuleux divertissent la cour.", q: "Quelle histoire extraordinaire a fait rire toute la cour ?", effects: [{ glory: "app" }] },
      failure: { text: "Empêtré dans vos mensonges, un rival vous accuse : duel.", q: "Quel mensonge s'est retourné contre vous, et qui vous accuse ?", effects: [duel] },
      fumble: { text: "Pris en flagrant délit de mensonge.", q: "Quel mensonge a-t-on découvert, et devant qui ?", effects: [{ honor: -1 }] }
    }
  } },
  { roll: 6, options: ["trait.just.left"], outcomes: {
    "trait.just.left": {
      critical: { text: "Vous refusez l'aide de votre seigneur dans un litige : il vous doit une faveur F1D6.", q: "Dans quel litige avez-vous refusé l'appui de votre seigneur, et pourquoi ?", effects: [{ note: "favor" }] },
      success: { text: "Jugement équitable, pots-de-vin refusés.", q: "Quelle affaire avez-vous jugée, et qui a tenté de vous acheter ?" },
      failure: { text: "1 £ de pots-de-vin acceptés.", q: "Qui vous a payé, et pour quel jugement ?", effects: [{ pounds: 1 }, { check: ["trait.honest.right", "trait.just.right"] }] },
      fumble: { text: "2 £ de pots-de-vin, puis une amende publique de 2 £ de l'évêque (si vous l'esquivez, cochez Égoïste et Matérialiste).", q: "Comment l'évêque a-t-il appris l'affaire, et qu'avez-vous fait de son amende ?", effects: [{ pounds: 2 }, { pounds: -2 }, { check: ["trait.honest.right", "trait.just.right"] }, { honor: -1 }] }
    }
  } },
  { roll: 7, options: ["trait.merciful.left"], outcomes: {
    "trait.merciful.left": {
      critical: { text: "1 £ pour les veuves et les orphelins ; le chapelain loue votre piété.", q: "Quelle veuve ou quel orphelin avez-vous secouru, et comment l'avez-vous appris ?", effects: [{ pounds: -1 }, { check: ["trait.spiritual.left"] }] },
      success: { text: "Votre justice est tempérée de miséricorde.", q: "Quel coupable avez-vous épargné, et pourquoi ?" },
      failure: { text: "Vous restez sourd aux suppliques : quelqu'un vous voue une Haine de 1D6+6.", q: "Quelle supplique avez-vous ignorée, et qui vous en veut désormais ?", effects: [{ note: "hatred" }] },
      fumble: { text: "Vous réduisez une famille au servage pour la faute d'une fille.", q: "Quelle était la faute de cette fille, et que devient sa famille ?", effects: [{ check: ["passion:station"] }] }
    }
  } },
  { roll: 8, options: ["trait.modest.left", "trait.modest.right"], outcomes: {
    "trait.modest.left": {
      critical: { text: "Vous félicitez celui qui s'est approprié votre idée : il vous doit une faveur F1D6.", q: "Qui s'est approprié votre idée, et pourquoi l'avez-vous laissé faire ?", effects: [{ note: "favor" }] },
      success: { text: "Vous laissez vos pairs passer devant vous à la table du seigneur.", q: "À qui avez-vous cédé votre place à la table du seigneur ?" },
      failure: { text: "Un ménestrel chante vos exploits (1 £).", q: "Quel exploit le ménestrel a-t-il chanté, et l'a-t-il embelli ?", effects: [{ pounds: -1 }, { glory: "app" }] },
      fumble: { text: "Vos vantardises offensent un chevalier : duel.", q: "Quelle vantardise a offensé ce chevalier, et qui est-il ?", effects: [duel] }
    },
    "trait.modest.right": {
      critical: { text: "Votre suzerain lève son verre à vos exploits.", q: "Quel exploit votre suzerain a-t-il salué, et devant qui ?", effects: [{ glory: "app3" }] },
      success: { text: "Vous vantez vos exploits.", q: "Quel exploit racontez-vous le plus volontiers, et avec quels ornements ?", effects: [{ glory: "app" }] },
      failure: { text: "Vous perdez un concours de vantardise.", q: "Contre qui avez-vous perdu ce concours de vantardise, et sur quel exploit ?" },
      fumble: { text: "Vos vantardises offensent un chevalier : duel.", q: "Quelle vantardise a offensé ce chevalier, et qui est-il ?", effects: [duel] }
    }
  } },
  { roll: 9, options: ["trait.prudent.left", "trait.prudent.right"], outcomes: {
    "trait.prudent.left": {
      critical: { text: "Provisions d'hiver bien préparées : 1 £ gagnée.", q: "Quelle disette redoutiez-vous en préparant si bien l'hiver ?", effects: [{ pounds: 1 }] },
      success: { text: "À la chasse, vous ne suivez pas les imprudents qui sautent le précipice.", q: "Qui a sauté le précipice ce jour-là, et qu'en est-il advenu ?" },
      failure: { text: "Vous sautez le précipice à cheval : Équitation −5 ; échec, vous perdez votre meilleur cheval de monte ; réussite, Gloire égale à l'ATT.", q: "Qu'est-ce qui vous a poussé à sauter, et qui vous regardait ?",
        effects: [{ test: { key: "skill.horsemanship", mod: -5, success: [{ glory: "app" }], failure: [{ note: "loseHorse" }] } }] },
      fumble: { text: "Seul contre un gros sanglier : affaibli, blessure de 3D6 ; 30 Gloire si vous réussissez un test de Lance.", q: "Pourquoi étiez-vous seul face à ce sanglier, et qui vous a trouvé ?",
        effects: [{ wound: "3D6" }, { check: ["skill.hunting"] }, { test: { key: "skill.spear", success: [{ glory: 30 }] } }] }
    },
    "trait.prudent.right": {
      critical: { text: "Vous abattez seul un gros sanglier.", q: "Où avez-vous abattu ce sanglier, et que fait-on de sa hure ?", effects: [{ glory: 30 }, { check: ["skill.spear", "skill.hunting"] }] },
      success: { text: "Vous franchissez le précipice avec aisance.", q: "Qui n'a pas osé vous suivre de l'autre côté du précipice ?", effects: [{ glory: "app" }, { check: ["skill.horsemanship"] }] },
      failure: { ifOpposite: "fails", text: "Vous renâclez au dernier moment ; si Prudent échoue aussi, Équitation −5 (échec : meilleur cheval perdu ; réussite : Gloire égale à l'ATT).", q: "Qu'avez-vous vu au bord du précipice qui vous a fait renâcler ?",
        effects: [{ test: { key: "skill.horsemanship", mod: -5, success: [{ glory: "app" }], failure: [{ note: "loseHorse" }] } }] },
      fumble: { text: "Le sanglier vous surprend : affaibli, blessure de 3D6 ; 30 Gloire si vous réussissez un test de Lance.", q: "Où le sanglier vous a-t-il surpris, et qui vous a ramené ?",
        effects: [{ wound: "3D6" }, { check: ["skill.hunting"] }, { test: { key: "skill.spear", success: [{ glory: 30 }] } }] }
    }
  } },
  { roll: 10, options: ["trait.spiritual.left"], outcomes: {
    "trait.spiritual.left": {
      critical: { text: "Pèlerinage (1 £) : une relance gratuite pour l'année à venir.", q: "Vers quel lieu saint êtes-vous parti, et quelle vision y avez-vous eue ?", effects: [{ pounds: -1 }, { note: "reroll" }] },
      success: { text: "Le chapelain ou le druide cite votre piété en exemple.", q: "Quelle action pieuse le chapelain (ou le druide) a-t-il citée en exemple ?" },
      failure: { text: "Offices négligés : −1 en Dévotion.", q: "Qu'est-ce qui vous a éloigné des offices cette année ?", effects: [{ passion: { match: "devotion", delta: -1 } }] },
      fumble: { text: "Votre manque de foi est dénoncé en chaire : −2 en Dévotion.", q: "Qu'a dit le prêtre (ou le druide) en chaire, et qui l'a entendu ?", effects: [{ passion: { match: "devotion", delta: -2 } }] }
    }
  } },
  { roll: 11, options: ["trait.temperate.left"], outcomes: {
    "trait.temperate.left": {
      critical: { text: "Vœu de pauvreté tenu : 1 £ d'économies.", q: "Pourquoi avez-vous fait vœu de pauvreté, et devant qui ?", effects: [{ pounds: 1 }] },
      success: { text: "Une vie sans excès.", q: "Quel plaisir avez-vous refusé cette année, et l'a-t-on remarqué ?" },
      failure: { text: "Biens de luxe : 1 £ de plus pour votre entretien.", q: "Quel objet de luxe n'avez-vous pas pu vous empêcher d'acheter ?", effects: [{ pounds: -1 }] },
      fumble: { text: "Festins et vins fins : 3 £ (ou −1 Honneur et une faveur F3 due au seigneur s'il paie vos dettes).", q: "Quel festin a ruiné votre bourse, et qui en a profité ?", effects: [{ pounds: -3 }] }
    }
  } },
  { roll: 12, options: ["trait.trusting.left"], outcomes: {
    "trait.trusting.left": {
      critical: { text: "Vous défendez publiquement un ami accusé : faveur F1D6.", q: "Quel ami était accusé, de quoi, et qui l'accusait ?", effects: [{ note: "favor" }] },
      success: { text: "Vous faites confiance à un proche malgré les rumeurs : cochez la passion qui vous lie à lui (ou créez Amour ou Loyauté 1D6+6).", q: "À qui avez-vous gardé votre confiance malgré les rumeurs, et que disait-on ?", effects: [{ note: "trustPassion" }] },
      failure: { text: "Vous accusez un courtisan, qui exige un duel.", q: "Qui avez-vous accusé, et sur quelle rumeur ?", effects: [duel] },
      fumble: { text: "Vos accusations déclenchent une querelle de famille.", q: "Qui avez-vous accusé, et quelle famille se dresse maintenant contre vous ?" }
    }
  } },
  { roll: 13, options: ["trait.valorous.left"], outcomes: {
    "trait.valorous.left": {
      critical: { text: "Vous sauvez seul un ami d'un sanglier.", q: "Quel ami avez-vous sauvé, et que vous doit-il désormais ?", effects: [{ glory: 30 }, { check: ["skill.hunting", "skill.spear"] }] },
      success: { text: "Chasse au sanglier.", q: "Avec qui avez-vous chassé, et qui a porté le coup final ?", effects: [{ glory: 10 }, { check: ["skill.hunting"] }] },
      failure: { text: "Vous feignez la maladie pour éviter la chasse.", q: "Quelle maladie avez-vous feinte, et qui n'a pas été dupe ?", effects: [{ check: ["trait.honest.right"] }] },
      fumble: { text: "Réfugié dans un arbre devant un sanglier.", q: "Qui vous a vu dans cet arbre, et combien de temps l'histoire va-t-elle courir ?", effects: [{ honor: -1 }] }
    }
  } },
  { roll: 14, options: ["passion:homage"], outcomes: {
    "passion:homage": {
      critical: { text: "Invité à la haute table de votre seigneur.", q: "Qu'avez-vous entendu à la haute table de votre seigneur ?", effects: [{ glory: "app3" }, { check: ["honor"] }] },
      success: { text: "Votre seigneur loue publiquement votre loyauté.", q: "Quel service votre seigneur a-t-il loué devant tous ?", effects: [{ glory: "app" }] },
      failure: { text: "Ignoré tout un festin : test de Modeste/Fier ; si Fier l'emporte, −1 en Hommage ou Allégeance.", q: "Pourquoi vous a-t-on ignoré à ce festin, croyez-vous ?",
        effects: [{ pair: { trait: "modest", right: [{ passion: { match: "homage", delta: -1 } }] } }] },
      fumble: { text: "Vous trahissez un secret : −1 Honneur ; test de Modeste/Fier : Fier, vous quittez la cour un an (−1 en Hommage) ; Modeste, pardon au printemps.", q: "Quel secret avez-vous trahi, et à qui l'avez-vous confié ?",
        effects: [{ honor: -1 }, { pair: { trait: "modest", right: [{ passion: { match: "homage", delta: -1 } }] } }] }
    }
  } },
  { roll: 15, options: ["passion:loveFamily"], outcomes: {
    "passion:loveFamily": {
      critical: { text: "Duel pour l'honneur des vôtres : blessure de 3D6, 30 Gloire.", q: "Qui avait insulté les vôtres, et que reste-t-il de lui ?", effects: [{ wound: "3D6" }, { check: ["trait.valorous.left", "passion:loveFamily"] }, { glory: 30 }] },
      success: { text: "Vous vous portez garant d'un parent accusé.", q: "Quel parent était accusé, et de quoi ?" },
      failure: { text: "Querelles mesquines dans la famille.", q: "Quelle querelle de famille a gâché les veillées d'hiver ?", effects: [{ passion: { match: "loveFamily", delta: -1 } }] },
      fumble: { text: "Vous calomniez un parent : −1 et une Jalousie envers lui.", q: "Quel parent avez-vous calomnié, et pourquoi le jalousez-vous ?", effects: [{ passion: { match: "loveFamily", delta: -1 } }] }
    }
  } },
  { roll: 16, options: ["honor"], outcomes: {
    honor: {
      critical: { text: "Votre seigneur loue votre honneur et vous offre 2 £.", q: "Quel acte d'honneur votre seigneur a-t-il récompensé ?", effects: [{ pounds: 2 }, { glory: "honor2" }, { check: ["passion:homage"] }] },
      success: { text: "Vos pairs louent votre conduite.", q: "Quelle conduite vos pairs ont-ils louée ?", effects: [{ glory: "app" }] },
      failure: { text: "Votre honneur est mis en cause : duel.", q: "Qui met votre honneur en cause, et sur quel soupçon ?", effects: [duel] },
      fumble: { text: "Rumeurs sur votre conduite indigne.", q: "Quelles rumeurs courent sur vous, et sont-elles fondées ?", effects: [{ honor: -1 }] }
    }
  } },
  { roll: 17, options: ["passion:hospitality"], outcomes: {
    "passion:hospitality": {
      critical: { text: "Votre seigneur vous visite et vous offre 2 £.", q: "Comment avez-vous reçu votre seigneur, et qu'a-t-il apprécié ?", effects: [{ pounds: 2 }, { glory: "app2" }, { check: ["passion:homage", "honor"] }] },
      success: { text: "Votre hospitalité est reconnue.", q: "Quel hôte avez-vous reçu cet hiver, et qu'a-t-il dit de votre maison ?", effects: [{ glory: "app" }] },
      failure: { text: "Accusé d'un manquement : banquet ordonné (1 £).", q: "Quel manquement vous reproche-t-on, et envers qui ?", effects: [{ pounds: -1 }] },
      fumble: { text: "Rumeurs : −1 en Hospitalité et un grand banquet (2 £).", q: "Qui répand ces rumeurs sur votre table, et pourquoi ?", effects: [{ passion: { match: "hospitality", delta: -1 } }, { pounds: -2 }] }
    }
  } },
  { roll: 18, options: ["passion:station"], outcomes: {
    "passion:station": {
      critical: { text: "Vous remettez à sa place un bourgeois parvenu : faveur F1D6 du seigneur.", q: "Quel bourgeois avez-vous remis à sa place, et comment ?", effects: [{ note: "favor" }] },
      success: { text: "Vous révélez la liaison du prêtre local.", q: "Comment avez-vous découvert la liaison du prêtre, et qu'est-il devenu ?" },
      failure: { text: "Ridicule à la Fête de l'Âne.", q: "Quel tour vous a-t-on joué à la Fête de l'Âne ?", effects: [{ honor: -1 }] },
      fumble: { text: "Vous prenez un chevalier pauvre pour un paysan : test de Modeste/Fier ; Modeste, vous payez son entretien (2 £) ; Fier, une Haine mutuelle naît.", q: "Qui était ce chevalier pauvre, et comment avez-vous réparé l'offense ?",
        effects: [{ pair: { trait: "modest", left: [{ pounds: -2 }], right: [{ note: "hatred" }] } }] }
    }
  } },
  { roll: 19, famous: true, options: ["passion:hate", "passion:loyaltyCompanions", "passion:loyaltyKing"], outcomes: {
    "passion:hate": {
      critical: { text: "Votre Haine vous pousse à agir : cochez Rancunier ; tests d'Hospitalité et d'Honneur (−1 sur échec) ; un échec : test de Cruel.", q: "Qu'avez-vous fait contre celui que vous haïssez ?", effects: [{ check: ["trait.forgiving.right"] }, { note: "hateAct" }] },
      success: { text: "Vous ruminez les affronts : cochez Rancunier.", q: "Quel affront ruminez-vous, et contre qui ?", effects: [{ check: ["trait.forgiving.right"] }] },
      failure: { text: "Plutôt serein : test d'Indulgent ; réussi, −1 en Haine et cochez Indulgent.", q: "Qu'est-ce qui, cet hiver, a adouci votre haine ?", effects: [{ note: "hateCalm" }] },
      fumble: { text: "Cela en vaut-il la peine ? −1 en Haine, cochez Indulgent.", q: "Qu'est-ce qui vous a fait douter que cette haine en vaille la peine ?", effects: [{ passion: { match: "hate", delta: -1 } }, { check: ["trait.forgiving.left"] }] }
    },
    "passion:loyaltyCompanions": {
      critical: { text: "Festin pour vos compagnons (1 £) ; vous aiderez celui qui en aura besoin.", q: "Lequel de vos compagnons aura bientôt besoin de vous, pensez-vous ?", effects: [{ pounds: -1 }, { glory: 10 }] },
      success: { text: "Festin pour vos compagnons (1 £).", q: "Quel souvenir commun a-t-on évoqué au festin des compagnons ?", effects: [{ pounds: -1 }, { glory: 10 }] },
      failure: { text: "Vous vous éloignez du groupe (trait dirigé positif perdu, ou négatif +1).", q: "Pourquoi vous êtes-vous éloigné de vos compagnons ?" },
      fumble: { text: "Vous ruminez une offense.", q: "Quelle offense d'un compagnon ruminez-vous ?", effects: [{ passion: { match: "loyaltyCompanions", delta: -1 } }] }
    },
    "passion:loyaltyKing": {
      critical: { text: "Votre émotion devant le roi fait l'admiration de tous.", q: "Qu'a fait le roi, ce jour-là, pour vous émouvoir ainsi ?", effects: [{ glory: "app" }, { check: ["honor"] }] },
      success: { text: "Vous reprenez des ivrognes qui moquaient le roi.", q: "Que disaient ces ivrognes, et qu'avez-vous répondu ?" },
      failure: { text: "Vous riez avec eux.", q: "Quelle plaisanterie sur le roi vous a fait rire, et qui l'a remarqué ?" },
      fumble: { text: "Vous doutez ouvertement d'un exploit du roi.", q: "De quel exploit du roi avez-vous douté, et devant qui ?", effects: [{ passion: { match: "loyaltyKing", delta: -1 } }] }
    }
  } },
  { roll: 20, choice: true }
];

/** Événement d'après le jet. */
export function winterEvent(roll) {
  return WINTER_EVENTS.find(e => e.roll === Number(roll)) ?? null;
}
