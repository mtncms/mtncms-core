import type { Messages } from "./translator.ts";

/**
 * MtnCMS's wording in French. Keys shared with MtnManager's hosted pages
 * read as they do there; the rest use the words French-speaking resorts
 * use, addressing guests as "vous" as the hosted pages do. Comments
 * are the English source's.
 */
export const fr: Messages = {
    // When live data was last updated
    "updated.time": "Mis à jour à {time}",
    "updated.label": "Mis à jour le {date} à {time}",

    // Something that didn't load
    "unavailable.snowReport":
        "Le bulletin d'enneigement n'est pas disponible pour le moment.",
    "unavailable.weather": "La météo n'est pas disponible pour le moment.",
    "unavailable.lifts":
        "L'état des remontées mécaniques n'est pas disponible pour le moment.",
    "unavailable.runs":
        "L'état des pistes n'est pas disponible pour le moment.",
    "unavailable.trails":
        "L'état des sentiers n'est pas disponible pour le moment.",
    "unavailable.terrainParks":
        "L'état des snowparks n'est pas disponible pour le moment.",
    "unavailable.hours": "Les horaires ne sont pas disponibles pour le moment.",
    "unavailable.calendar":
        "Le calendrier n'est pas disponible pour le moment.",
    "unavailable.parking":
        "L'état des parkings n'est pas disponible pour le moment.",
    "unavailable.webcams":
        "Les webcams ne sont pas disponibles pour le moment.",
    "unavailable.powderAlerts":
        "Les alertes neige ne sont pas disponibles pour le moment.",

    // Today's hours
    "hours.open": "Ouvert {hours}",
    "hours.openingDay": "Ouverture de la saison le {date}",
    "hours.summerOpening": "Ouverture estivale le {date}",
    "status.label": "Statut",
    "status.closedToday": "Fermé aujourd'hui",
    "status.notesReadMore": "Lire la suite",
    "status.notesReadLess": "Réduire",

    // Conditions strip and card
    "conditions.today": "Aujourd'hui",
    "conditions.todaysConditions": "Conditions du jour",
    "conditions.temperature": "Température",

    // Closures. The short ones label a day on the calendar.
    "closure.default": "Fermé",
    "closure.extremeCold": "Fermé en raison du froid extrême",
    "closure.highWinds": "Fermé en raison de vents forts",
    "closure.snowConditions": "Fermé en raison des conditions de neige",
    "closure.mechanicalIssues": "Fermé en raison de problèmes mécaniques",
    "closure.short.extremeCold": "Froid extrême",
    "closure.short.highWinds": "Vents forts",
    "closure.short.snowConditions": "Conditions de neige",
    "closure.short.mechanicalIssues": "Problèmes mécaniques",

    // Surface conditions (codes mirror the data source's)
    "surface.BS": "Plaques sans neige",
    "surface.CO": "Neige de printemps",
    "surface.FG": "Neige granuleuse gelée",
    "surface.HP": "Neige dure",
    "surface.IP": "Plaques de glace",
    "surface.IS": "Surface verglacée",
    "surface.LG": "Neige granuleuse meuble",
    "surface.MG": "Damée",
    "surface.P": "Poudreuse",
    "surface.PP": "Poudreuse tassée",
    "surface.SC": "Conditions printanières",
    "surface.TC": "Faible enneigement",
    "surface.V": "Variable",
    "surface.WG": "Neige granuleuse humide",
    "surface.WP": "Poudreuse humide",

    // Gauges, and the same counts in the conditions strip
    "gauge.lifts": "Remontées",
    "gauge.runs": "Pistes",
    "gauge.groomed": "Damées",
    "gauge.trails": "Sentiers",
    "gauge.parks": "Snowparks",
    "gauge.groomedCount": "Damées : {count}",
    "gauge.liftsOpen": "Remontées : {open} ouvertes sur {total}",
    "gauge.runsOpen": "Pistes : {open} ouvertes sur {total}",
    "gauge.parksOpen": "Snowparks : {open} ouverts sur {total}",
    "gauge.trailsOpen": "Sentiers : {open} ouverts sur {total}",

    // Snow
    "snow.heading": "Neige",
    "snow.unitImperial": "po",
    "snow.unitMetric": "cm",
    "snow.overnight": "Nuit",
    "snow.last24h": "24 heures",
    "snow.last48h": "48 heures",
    "snow.last7d": "7 jours",
    "snow.season": "Saison",
    "snow.base": "Sous-couche",
    "snow.surface": "État de la neige",

    // Weather
    "weather.heading": "Météo",
    "weather.feelsLike": "Ressenti",
    "weather.wind": "Vent",
    "weather.today": "auj.",
    "weather.areas": "Sur le domaine",
    "weather.nextHours": "Prochaines heures",
    "weather.forecast": "Prévisions",
    "weather.precipitationChance": "Probabilité de précipitations",
    "weather.expectedSnowfall": "Neige fraîche attendue",
    "weather.low": "Min",
    "weather.high": "Max",

    // News
    "news.heading": "Actualités",

    // Units
    "units.label": "Unités",
    "units.metric": "Métrique : °C et cm",
    "units.imperial": "Impérial : °F et pouces",

    // Lifts
    "lifts.heading": "Remontées mécaniques",
    "lift.status.open": "Ouvert",
    "lift.status.onHold": "En pause",
    "lift.status.closed": "Fermé",
    "lift.wait": "Temps d'attente",
    "lift.waitLabel": "Attente :",
    "lift.waitMinutes": "{minutes} min",
    "lift.type.gondola": "Télécabine",
    "lift.type.gondolaCapacity": "Télécabine {capacity} places",
    "lift.type.tram": "Téléphérique",
    "lift.type.eightPack": "Télésiège 8 places",
    "lift.type.sixPack": "Télésiège 6 places",
    "lift.type.quad": "Télésiège 4 places",
    "lift.type.triple": "Télésiège 3 places",
    "lift.type.double": "Télésiège 2 places",
    "lift.type.highSpeed.eightPack": "Télésiège 8 places débrayable",
    "lift.type.highSpeed.sixPack": "Télésiège 6 places débrayable",
    "lift.type.highSpeed.quad": "Télésiège 4 places débrayable",
    "lift.type.highSpeed.triple": "Télésiège 3 places débrayable",
    "lift.type.highSpeed.double": "Télésiège 2 places débrayable",
    "lift.type.magicCarpet": "Tapis roulant",
    "lift.type.tBar": "Téléski à archets",
    "lift.type.platter": "Téléski à perche",
    "lift.type.ropeTow": "Téléski à câble",
    "lift.type.funicular": "Funiculaire",
    "lift.length": "Longueur",
    "lift.vertical": "Dénivelé",
    "lift.hours": "Horaires",
    "lift.travelTime": "Durée du trajet",

    // Runs
    "runs.heading": "Pistes",
    "run.status.open": "Ouverte",
    "run.status.closed": "Fermée",
    "run.status.onHold": "En pause",
    "run.nightSkiing": "Ski de nuit",
    "run.snowmaking": "Neige de culture",
    "runs.filterLabel": "Afficher les pistes",
    "runs.filterAll": "Toutes",
    "runs.filterGroomed": "Damées ({count})",
    "runs.noneGroomed": "Aucune piste damée",
    "runs.groomedBadge": "Damée",

    // Trail signs
    "difficulty.beginner": "Débutant",
    "difficulty.intermediate": "Intermédiaire",
    "difficulty.advanced": "Difficile",
    "difficulty.expert": "Expert",
    "trailSign.unknown": "Difficulté inconnue",
    "trailSign.numbered": "{label}, n° {number}",

    // Summer trails
    "summerTrails.heading": "Sentiers",
    "summerTrail.status.open": "Ouvert",
    "summerTrail.status.closed": "Fermé",
    "summerTrail.status.onHold": "En pause",
    // What a trail is for, in its sign's tooltip
    "summerTrail.use.hiking": "Randonnée",
    "summerTrail.use.mountainBiking": "VTT",
    "summerTrail.use.eBiking": "VTT électrique",
    "summerTrail.use.gravelBiking": "Gravel",
    "summerTrail.use.trailRunning": "Trail",
    "summerTrail.use.onLeashDogs": "Chiens en laisse",
    "summerTrail.use.offLeashDogs": "Chiens sans laisse",
    "summerTrail.use.horsebackRiding": "Équitation",

    // Terrain parks
    "terrainParks.heading": "Snowparks",
    "terrainPark.status.open": "Ouvert",
    "terrainPark.status.closed": "Fermé",
    "terrainPark.status.onHold": "En pause",
    "terrainParkFeature.status.open": "Ouvert",
    "terrainParkFeature.status.closed": "Fermé",
    "terrainParkFeature.sizeTitle": "Taille : {size}",
    "terrainPark.features": "Modules",
    "terrainPark.count.jump.one": "{count} saut",
    "terrainPark.count.jump.other": "{count} sauts",
    "terrainPark.count.box.one": "{count} box",
    "terrainPark.count.box.other": "{count} box",
    "terrainPark.count.rail.one": "{count} rail",
    "terrainPark.count.rail.other": "{count} rails",
    "terrainPark.count.other.one": "{count} autre",
    "terrainPark.count.other.other": "{count} autres",

    // Photos, opened large
    "photos.larger": "{name}, en grand",
    "photos.photos": "Photos",
    "photos.previous": "Photo précédente",
    "photos.position": "Photo {number} sur {total}",
    "photos.next": "Photo suivante",
    "photos.close": "Fermer",

    // A YouTube or Vimeo video
    "video.play": "Lire la vidéo",
    "video.playNamed": "Lire {name}",
    "video.video": "Vidéo",

    // Areas, for things listed by where they are on the mountain
    "area.unnamed": "Secteur sans nom",
    "area.otherLifts": "Autres",
    "area.otherRuns": "Autres",
    "area.otherTrails": "Autres",
    "area.otherParks": "Autres",
    "area.otherWebcams": "Autres",

    // Hours page and calendar
    "hoursPage.heading": "Horaires",
    "hoursPage.regularHeading": "Horaires habituels",
    "hoursPage.upcomingHeading": "Horaires à venir",
    "hoursPage.upcoming": "À venir",
    "hoursPage.noRegularHours":
        "Revenez bientôt pour découvrir les prochains horaires.",
    "hoursPage.lifts": "Remontées mécaniques",
    "hoursPage.amenities": "Restaurants et services",
    "hoursPage.from": "À partir du {date}",
    "hoursPage.until": "Jusqu'au {date}",
    "hoursPage.everyDay": "Tous les jours",
    "hoursPage.dayPair": "{first} et {last}",
    "calendar.heading": "Calendrier",
    "calendar.prevMonth": "Mois précédent",
    "calendar.nextMonth": "Mois suivant",
    "calendar.today": "Aujourd'hui",
    "calendar.open": "Ouvert",
    "calendar.closed": "Fermé",
    "calendar.events": "Événements",

    // Seasons
    "season.winter": "Hiver",
    "season.summer": "Été",

    // Parking
    "parking.status.open": "Ouvert",
    "parking.status.full": "Complet",
    "parking.status.closed": "Fermé",
    "parking.shuttle": "Navette",
    "parking.paid": "Payant",
    "parking.reservationRequired": "Réservation obligatoire",
    "parking.spaces.one": "{count} place",
    "parking.spaces.other": "{count} places",
    "parking.directions": "Itinéraire",
    "location.map": "Carte",

    // Webcams
    "webcams.link": "Webcams",
    "webcams.today": "Aujourd'hui",
    "webcams.yesterday": "Hier",
    "webcams.pastMonths": "Mois précédents",
    "webcams.larger": "{name}, en grand",
    "webcams.imageUnavailable": "Image indisponible",
    "webcams.cameras": "Webcams",
    "webcams.previous": "Webcam précédente",
    "webcams.position": "Webcam {number} sur {total}",
    "webcams.next": "Webcam suivante",
    "webcams.close": "Fermer",
    "webcams.elevation": "Altitude",
    "webcams.unavailable": "Cette image n'est pas disponible pour le moment.",
    "webcams.noEarlier": "Aucune image plus ancienne.",
    "webcams.noneThisDay": "Aucune image ce jour-là.",
    "webcams.loading": "Chargement…",
    "webcams.historyUnavailable":
        "Les images précédentes ne sont pas disponibles pour le moment.",
    "webcams.day": "Jour",
    "webcams.time": "Heure",
    "webcams.latest": "Dernière",
    "webcams.imageChoice": "Image à afficher",
    "webcams.lastDaylight": "Dernière de jour",
    "webcams.lastDaylightAt": "Dernière de jour, {time}",
    "webcams.daylight": "De jour",
    "webcams.play": "Lecture",
    "webcams.pause": "Pause",

    // Trail maps
    "title.trailMap": "Plan des pistes",
    "trailMap.numbered": "Plan {number}",
    "trailMap.tabs": "Plans des pistes",
    "trailMap.download": "Télécharger le plan",

    // Powder alert sign-up. The consent sentence is the web half of the
    // double opt-in (see MtnManager's hosted pages, which word it the same):
    // `{privacy}` is a link, and STOP stays English, as carriers match it.
    // YES is the reply MtnManager's confirmation text asks for.
    "powderAlerts.thresholdLabel": "Prévenez-moi dès qu'il tombe",
    "powderAlerts.phoneLabel": "Numéro de mobile",
    "powderAlerts.countryLabel": "Indicatif du pays",
    "powderAlerts.consent":
        "J'accepte de recevoir des alertes neige automatiques et récurrentes de {resort} à ce numéro et j'accepte la {privacy}. Des frais de message et de données peuvent s'appliquer. Répondez STOP pour annuler à tout moment.",
    "powderAlerts.privacy": "Politique de confidentialité",
    "powderAlerts.submit": "S'inscrire",
    "powderAlerts.submitting": "Inscription…",
    "powderAlerts.doneTitle": "Presque terminé",
    "powderAlerts.doneText":
        "Consultez votre téléphone : nous avons envoyé un SMS au {number}. Répondez OUI pour confirmer.",
    "powderAlerts.summary":
        "Alertes dès {amount} de neige fraîche en 24 heures",
    "powderAlerts.again": "Inscrire un autre numéro",
    "powderAlerts.errorPhone":
        "Saisissez un numéro de mobile valide, avec le bon indicatif de pays.",
    "powderAlerts.statusBlocked":
        "Nous n'avons pas pu inscrire ce numéro. Vous vous êtes peut-être désinscrit précédemment.",
    "powderAlerts.errorUnavailable":
        "Les alertes par SMS ne sont pas disponibles pour cette station pour le moment.",
    "powderAlerts.errorRateLimited":
        "Trop de tentatives d'inscription pour ce numéro. Réessayez plus tard.",
    "powderAlerts.errorGeneric":
        "Une erreur s'est produite. Veuillez réessayer.",

    // Site header and footer
    "nav.main": "Navigation principale",
    "nav.menu": "Menu",
    "nav.footer": "Pied de page",
    "nav.more": "Liens utiles",
    "alert.label": "Alerte",
    "footer.rights": "Tous droits réservés.",
    "footer.poweredBy": "Propulsé par",
    "footer.emergency": "Urgences / Secours sur pistes",
    "footer.appStore": "Télécharger dans l'App Store",
    "footer.googlePlay": "Disponible sur Google Play",
    "footer.app": "Téléchargez notre application",
    "footer.season": "Saison",
    "footer.language": "Langue",

    // News, events, amenities, programs, products and jobs
    "news.none": "Aucune actualité pour le moment.",
    "events.none": "Aucun événement à venir pour le moment.",
    "events.repeat.weekly": "Chaque {days}",
    "events.repeat.until": "Jusqu'au {date}",
    "events.repeat.first": "Le premier {days} de chaque mois",
    "events.repeat.second": "Le deuxième {days} de chaque mois",
    "events.repeat.third": "Le troisième {days} de chaque mois",
    "events.repeat.fourth": "Le quatrième {days} de chaque mois",
    "events.repeat.last": "Le dernier {days} de chaque mois",
    "events.nextDates": "Prochaines dates",
    "newsletter.email": "Adresse e-mail",
    "newsletter.subscribe": "S'abonner",
    "prices.from": "À partir de {price}",
    "prices.free": "Gratuit",
    "prices.unit.day": "{price} par jour",
    "prices.unit.hour": "{price} par heure",
    "prices.unit.person": "{price} par personne",
    "prices.unit.night": "{price} par nuit",
    "prices.unit.week": "{price} par semaine",
    "programs.details": "En savoir plus",
    "programs.book": "Réserver",
    "booking.heading": "Réservez votre séjour",
    "booking.checkIn": "Arrivée",
    "booking.nights": "Nuits",
    "booking.adults": "Adultes",
    "booking.guests": "Personnes",
    "booking.children": "Enfants",
    "booking.decrease": "Moins",
    "booking.increase": "Plus",
    "booking.submit": "Voir les disponibilités",
    "booking.book": "Réserver",
    // An amenity's menus
    "menus.heading": "Menu",
    "menus.sections": "Rubriques du menu",
    "menus.from": "À partir du {date}",
    "menus.until": "Jusqu'au {date}",
    "menus.dates": "Du {from} au {until}",
    "menus.viewPdf": "Voir le menu",
    "menus.inLanguage": "En {language}",
    "menus.soldOut": "Épuisé",
    "menus.featured": "Spécialité de la maison",
    "menus.onRequest": "{tag} sur demande",
    "menus.allergens": "Allergènes : {list}",
    "dietary.vegetarian": "Végétarien",
    "dietary.vegan": "Végan",
    "dietary.gluten_free": "Sans gluten",
    "dietary.dairy_free": "Sans produits laitiers",
    "dietary.nut_free": "Sans fruits à coque",
    "dietary.halal": "Halal",
    "dietary.kosher": "Casher",
    "dietary.spicy": "Épicé",
    "allergen.gluten": "Gluten",
    "allergen.crustaceans": "Crustacés",
    "allergen.eggs": "Œufs",
    "allergen.fish": "Poisson",
    "allergen.peanuts": "Arachides",
    "allergen.soybeans": "Soja",
    "allergen.milk": "Lait",
    "allergen.tree_nuts": "Fruits à coque",
    "allergen.celery": "Céleri",
    "allergen.mustard": "Moutarde",
    "allergen.sesame": "Sésame",
    "allergen.sulphites": "Sulfites",
    "allergen.lupin": "Lupin",
    "allergen.molluscs": "Mollusques",
    "level.first_time": "Grand débutant",
    "level.beginner": "Débutant",
    "level.intermediate": "Intermédiaire",
    "level.advanced": "Confirmé",
    "level.expert": "Expert",
    "ages.range": "{min} à {max} ans",
    "ages.exactly": "{age} ans",
    "ages.over": "Dès {min} ans",
    "ages.under": "Jusqu'à {max} ans",
    "sport.ski": "Ski",
    "sport.snowboard": "Snowboard",
    "sport.nordic": "Ski de fond",
    "sport.bike": "VTT",
    "jobs.none": "Aucun poste à pourvoir pour le moment. Revenez bientôt.",
    "jobs.otherPositions": "Autres postes",
    "jobs.closed": "Les candidatures pour ce poste sont closes.",
    "jobs.apply": "Postuler",
    "jobs.applyBy": "Candidatures jusqu'au {date}",
    "employment.full_time": "Temps plein",
    "employment.part_time": "Temps partiel",
    "employment.seasonal": "Saisonnier",
    "employment.intern": "Stage",
    "employment.volunteer": "Bénévolat",
    "amenity.lodge": "Chalets",
    "amenity.restaurant": "Restaurants",
    "amenity.coffee": "Cafés",
    "amenity.bar": "Bars",
    "amenity.hotel": "Hôtels",
    "amenity.ski_school": "École de ski",
    "amenity.rental_shop": "Location de matériel",
    "amenity.retail": "Boutiques",
    "amenity.ticketing": "Billetterie",
    "amenity.daycare": "Garderie",
    "amenity.tubing": "Snowtubing",
    "amenity.skating": "Patinage",
    "amenity.lockers": "Casiers",
    "amenity.other": "Autres",
    "amenity.status.open": "Ouvert",
    "amenity.status.closed": "Fermé",
    "amenity.status.onHold": "En pause",

    // The page for an address with nothing at it
    "notFound.title": "404 : page introuvable",
    "notFound.lead":
        "Nous n'avons pas trouvé cette page. Elle a peut-être été déplacée, ou le lien n'est plus à jour.",
    "notFound.home": "Retour à l'accueil",

    // The bar above the site while an editor previews drafts
    "preview.label": "Aperçu",
    "preview.drafts": "Vous prévisualisez les brouillons.",
    "preview.season": "Saison de l'aperçu",
    "preview.exit": "Quitter l'aperçu",
};
