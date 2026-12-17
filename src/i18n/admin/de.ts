/**
 * MtnCMS's admin in German. Keys are the English (see `en.ts`); keep the
 * {placeholders}.
 */

import type { AdminMessages } from "./index.ts";

export const de: AdminMessages = {
    // Labels, descriptions and options
    Page: "Seite",
    Pages: "Seiten",
    Content: "Inhalte",
    Title: "Titel",
    Slug: "Adresse",
    "The page's address. Leave empty to make one from the title.":
        "Die Adresse der Seite. Leer lassen, um sie aus dem Titel zu erstellen.",
    Layout: "Layout",
    Layouts: "Layouts",
    "Page header": "Seitenkopf",
    "Page headers": "Seitenköpfe",
    Headers: "Kopfbereiche",
    Heading: "Überschrift",
    "Leave empty to use the page's title.":
        "Leer lassen, um den Titel der Seite zu verwenden.",
    Subheading: "Unterüberschrift",
    Image: "Bild",
    Background: "Hintergrund",
    None: "Keiner",
    Light: "Hell",
    Dark: "Dunkel",
    "Nav color": "Navigationsfarbe",
    Hero: "Hero-Bereich",
    Heroes: "Hero-Bereiche",
    "Show today's conditions": "Aktuelle Verhältnisse anzeigen",
    "Conditions card": "Karte mit den Verhältnissen",
    "What's open": "Geöffnet",
    "Runs open (summer trails in summer)":
        "Geöffnete Pisten (im Sommer Wanderwege)",
    "Conditions card color": "Farbe der Karte mit den Verhältnissen",
    "Conditions card link": "Link der Karte mit den Verhältnissen",
    Label: "Beschriftung",
    "Link to": "Link auf",
    "Page on this site": "Seite dieser Website",
    URL: "URL",
    "Webcams link": "Webcam-Link",
    "Section heading links": "Links der Abschnittstitel",
    Runs: "Pisten",
    "Summer trails": "Sommerwege",
    "Brand color": "Markenfarbe",
    "Quick links": "Schnelllinks",
    Colors: "Farben",
    Color: "Farbe",
    "Card color": "Kartenfarbe",
    "Link text": "Linktext",
    Accent: "Akzent",
    Items: "Einträge",
    Link: "Link",
    Links: "Links",
    Icon: "Symbol",
    Ticket: "Ticket",
    "Trail map": "Pistenplan",
    Snowflake: "Schneeflocke",
    Snowfall: "Neuschnee",
    Lift: "Lift",
    Mountain: "Berg",
    Lessons: "Kurse",
    Lodging: "Unterkunft",
    Hours: "Öffnungszeiten",
    Webcam: "Webcam",
    Dining: "Gastronomie",
    Calendar: "Kalender",
    Shuttle: "Shuttle",
    Parking: "Parkplätze",
    Après: "Après-Ski",
    Location: "Ort",
    Jobs: "Jobs",
    Bike: "Bike",
    Groups: "Gruppen",
    Gift: "Geschenk",
    Shop: "Shop",
    Weather: "Wetter",
    Information: "Information",
    Email: "E-Mail",
    Phone: "Telefon",
    "Rich Text": "Formatierter Text",
    Card: "Karte",
    Cards: "Karten",
    Body: "Text",
    "Photo height": "Fotohöhe",
    Short: "Niedrig",
    Tall: "Hoch",
    "Mountain stats": "Bergdaten",
    Stat: "Kennzahl",
    Stats: "Kennzahlen",
    Value: "Wert",
    Unit: "Einheit",
    Quote: "Zitat",
    Quotes: "Zitate",
    Detail: "Detail",
    "Photo gallery": "Fotogalerie",
    "Photo galleries": "Fotogalerien",
    Photos: "Fotos",
    Button: "Schaltfläche",
    "Allow opening photos in full screen": "Fotos im Vollbild öffnen lassen",
    Video: "Video",
    Videos: "Videos",
    "Video link": "Videolink",
    "A YouTube or Vimeo link.": "Ein YouTube- oder Vimeo-Link.",
    Shape: "Format",
    Automatic: "Automatisch",
    "Widescreen (16:9)": "Breitbild (16:9)",
    "Classic (4:3)": "Klassisch (4:3)",
    "Vertical (9:16)": "Hochformat (9:16)",
    "Cover image": "Titelbild",
    "Leave empty for the video's own thumbnail.":
        "Leer lassen für das eigene Vorschaubild des Videos.",
    Caption: "Bildunterschrift",
    Embed: "Einbettung",
    Embeds: "Einbettungen",
    "Embed link": "Einbettungslink",
    "The address of the page to show, from the provider's embed or iframe code.":
        "Die Adresse der anzuzeigenden Seite, aus dem Einbettungs- oder iframe-Code des Anbieters.",
    "Fixed height": "Feste Höhe",
    Square: "Quadratisch",
    "Height (px)": "Höhe (px)",
    Permissions: "Berechtigungen",
    "What the page may ask the visitor's browser for. Only give what it needs.":
        "Worauf die Seite im Browser der Besucher zugreifen darf. Nur das Nötige erlauben.",
    "Full screen": "Vollbild",
    Payment: "Zahlung",
    Microphone: "Mikrofon",
    "Copy to clipboard": "In die Zwischenablage kopieren",
    Logos: "Logos",
    Size: "Größe",
    "For logos in more than one size, add a block for each.":
        "Für Logos in mehreren Größen fügen Sie für jede Größe einen Block hinzu.",
    Small: "Klein",
    Medium: "Mittel",
    Large: "Groß",
    Logo: "Logo",
    Name: "Name",
    Url: "URL",
    FAQ: "FAQ",
    FAQs: "FAQs",
    Question: "Frage",
    Questions: "Fragen",
    Answer: "Antwort",
    "Map and directions": "Karte und Anfahrt",
    "Maps and directions": "Karten und Anfahrt",
    "Shows the address from Site settings.":
        "Zeigt die Adresse aus den Website-Einstellungen.",
    "Show Directions": "Route anzeigen",
    "Show Map": "Karte anzeigen",
    "Google Maps link": "Google-Maps-Link",
    "Paste the resort's Google Maps link to pin the map and directions to the right spot. Leave empty to use the address.":
        "Fügen Sie den Google-Maps-Link des Skigebiets ein, damit Karte und Route zur richtigen Stelle führen. Leer lassen, um die Adresse zu verwenden.",
    "Lifts open": "Geöffnete Lifte",
    "Runs groomed": "Präparierte Pisten",
    "Terrain parks open": "Geöffnete Snowparks",
    "Recent snow (best period)": "Neuschnee (bester Zeitraum)",
    "Overnight snow": "Neuschnee über Nacht",
    "24h snow": "Neuschnee 24 h",
    "48h snow": "Neuschnee 48 h",
    "7-day snow": "Neuschnee 7 Tage",
    "Season snow": "Schnee der Saison",
    "Base depth": "Unterlage",
    "Conditions report": "Schnee- und Pistenbericht",
    "Conditions reports": "Schnee- und Pistenberichte",
    Sections: "Abschnitte",
    "Snow and terrain parks are left out in summer.":
        "Schnee und Snowparks entfallen im Sommer.",
    News: "Aktuelles",
    Snow: "Schnee",
    "Snow metrics": "Schneedaten",
    Lifts: "Lifte",
    "Runs/Trails": "Pisten/Wege",
    "Terrain parks": "Snowparks",
    Season: "Saison",
    "The site's season": "Saison der Website",
    "Always winter": "Immer Winter",
    "Always summer": "Immer Sommer",
    "Show last updated times": "Aktualisierungszeiten anzeigen",
    "Show summary row": "Übersichtszeile anzeigen",
    "Show Regular Hours": "Reguläre Öffnungszeiten anzeigen",
    "Show Calendar": "Kalender anzeigen",
    "Show Calendar Events": "Veranstaltungen im Kalender anzeigen",
    "Show Lift Hours": "Öffnungszeiten der Bergbahnen anzeigen",
    "Show Amenity Hours": "Öffnungszeiten der Einrichtungen anzeigen",
    Amenities: "Einrichtungen",
    "Which amenities' hours to show, in this order. Leave empty to show every one that keeps hours.":
        "Die Einrichtungen, deren Öffnungszeiten angezeigt werden, in dieser Reihenfolge. Leer lassen, um alle mit Öffnungszeiten anzuzeigen.",
    Amenity: "Einrichtung",
    "Trail maps": "Pistenpläne",
    Map: "Plan",
    "MtnManager (interactive)": "MtnManager (interaktiv)",
    "Uploaded image": "Hochgeladenes Bild",
    "Leave empty to use its name in MtnManager.":
        "Leer lassen, um seinen Namen in MtnManager zu verwenden.",
    "Map to download": "Plan zum Herunterladen",
    "A PDF or full-size image, downloaded from a button beside the map.":
        "Ein PDF oder Bild in voller Größe, über eine Schaltfläche neben dem Plan herunterladbar.",
    "Maximum height": "Maximale Höhe",
    "In pixels.": "In Pixeln.",
    Webcams: "Webcams",
    "Every MtnManager webcam": "Alle Webcams aus MtnManager",
    "New ones show up on their own. Turn off to choose which to show.":
        "Neue erscheinen automatisch. Ausschalten, um auszuwählen, welche angezeigt werden.",
    Cameras: "Kameras",
    "Cameras with an image address, shown after MtnManager's. With every webcam turned off, choose MtnManager's here too, in the order to show them.":
        "Kameras mit einer Bildadresse, angezeigt nach denen aus MtnManager. Ist „Alle Webcams“ ausgeschaltet, wählen Sie hier auch die aus MtnManager, in der gewünschten Reihenfolge.",
    "Each camera's name and image address.":
        "Name und Bildadresse jeder Kamera.",
    Camera: "Kamera",
    "Image address": "Bildadresse",
    "An address that always serves the camera's newest image.":
        "Eine Adresse, die immer das neueste Bild der Kamera liefert.",
    Elevation: "Höhe",
    Meters: "Meter",
    Feet: "Fuß",
    "Show the last daylight image at night":
        "Nachts das letzte Bild bei Tageslicht zeigen",
    "Show Area": "Gebiet anzeigen",
    "Show Features": "Elemente anzeigen",
    Grid: "Raster",
    "Full width": "Volle Breite",
    "Terrain park": "Snowpark",
    "Mountain highlights": "Highlights am Berg",
    Run: "Piste",
    "Summer trail": "Sommerweg",
    Photo: "Foto",
    "Leave empty to use the photos from MtnManager.":
        "Leer lassen, um die Fotos aus MtnManager zu verwenden.",
    "Parking status": "Parkplatzstatus",
    "News feed": "News-Feed",
    "News feeds": "News-Feeds",
    Lists: "Listen",
    Limit: "Höchstanzahl",
    "Events list": "Veranstaltungsliste",
    "Events lists": "Veranstaltungslisten",
    Category: "Kategorie",
    "Event types": "Veranstaltungsarten",
    "Leave empty to show every type.": "Leer lassen, um alle Arten anzuzeigen.",
    "Race or competition": "Rennen oder Wettkampf",
    "Music and après": "Musik und Après-Ski",
    Family: "Familie",
    "Lessons and clinics": "Kurse und Trainings",
    "Food and drink": "Essen und Trinken",
    Community: "Gemeinschaft",
    Promotion: "Aktion",
    Other: "Sonstiges",
    "Amenities directory": "Einrichtungsverzeichnis",
    "Amenities directories": "Einrichtungsverzeichnisse",
    Categories: "Kategorien",
    "Leave empty to show every amenity.":
        "Leer lassen, um alle Einrichtungen anzuzeigen.",
    Lodges: "Hütten",
    Restaurants: "Restaurants",
    Coffee: "Cafés",
    Bars: "Bars",
    Hotels: "Hotels",
    "Ski school": "Skischule",
    Rentals: "Skiverleih",
    Retail: "Shops",
    Tickets: "Kassen",
    Childcare: "Kinderbetreuung",
    Tubing: "Snowtubing",
    Skating: "Eislaufen",
    Lockers: "Schließfächer",
    "Pricing table": "Preistabelle",
    "Pricing tables": "Preistabellen",
    "Leave empty to show every product.":
        "Leer lassen, um alle Produkte anzuzeigen.",
    "Lift tickets": "Skipässe",
    "Season passes": "Saisonkarten",
    Packages: "Pakete",
    "Gift cards": "Gutscheine",
    Products: "Produkte",
    "Or pick products to show, in this order, e.g. to compare passes.":
        "Oder wählen Sie die anzuzeigenden Produkte in dieser Reihenfolge aus, z. B. um Saisonkarten zu vergleichen.",
    "Programs list": "Angebotsliste",
    "Programs lists": "Angebotslisten",
    "Leave empty to show every program.":
        "Leer lassen, um alle Angebote anzuzeigen.",
    Audience: "Zielgruppe",
    "By the program's ages: kids up to 12, teens 13–17, adults 18 and up. Programs without ages show for everyone. Leave empty for every age.":
        "Nach dem Alter des Angebots: Kinder bis 12, Jugendliche 13–17, Erwachsene ab 18. Angebote ohne Altersangabe erscheinen für alle. Leer lassen für jedes Alter.",
    Kids: "Kinder",
    Teens: "Jugendliche",
    Adults: "Erwachsene",
    Sport: "Sportart",
    "Leave empty for every sport.": "Leer lassen für alle Sportarten.",
    "Leave empty for every season. Programs that run all year show in both.":
        "Leer lassen für alle Saisons. Ganzjährige Angebote erscheinen in beiden.",
    "Camps and clinics": "Camps und Trainings",
    "Tours and guiding": "Touren und Führungen",
    "Jobs list": "Stellenliste",
    "Jobs lists": "Stellenlisten",
    "Newsletter sign-up": "Newsletter-Anmeldung",
    "Newsletter sign-ups": "Newsletter-Anmeldungen",
    "Sign-ups": "Anmeldungen",
    "Action Url": "Action-URL",
    "The form action URL from your email tool's embedded sign-up form (Mailchimp, Constant Contact…).":
        "Die Action-URL aus dem eingebetteten Anmeldeformular Ihres E-Mail-Tools (Mailchimp, Constant Contact …).",
    "Email Field Name": "Name des E-Mail-Felds",
    "Button Label": "Beschriftung der Schaltfläche",
    "Powder alerts sign-up": "Anmeldung zum Schneealarm",
    "Powder alerts sign-ups": "Anmeldungen zum Schneealarm",
    Text: "Text",
    "Snowfall amounts": "Neuschneemengen",
    Countries: "Länder",
    "United States (+1)": "USA (+1)",
    "Canada (+1)": "Kanada (+1)",
    "Switzerland (+41)": "Schweiz (+41)",
    "France (+33)": "Frankreich (+33)",
    "Italy (+39)": "Italien (+39)",
    "Austria (+43)": "Österreich (+43)",
    "Germany (+49)": "Deutschland (+49)",
    "Spain (+34)": "Spanien (+34)",
    "Andorra (+376)": "Andorra (+376)",
    "United Kingdom (+44)": "Vereinigtes Königreich (+44)",
    "Norway (+47)": "Norwegen (+47)",
    "Sweden (+46)": "Schweden (+46)",
    "Finland (+358)": "Finnland (+358)",
    "Japan (+81)": "Japan (+81)",
    "New Zealand (+64)": "Neuseeland (+64)",
    "Australia (+61)": "Australien (+61)",
    Overview: "Übersicht",
    Description: "Beschreibung",
    "Meta Image": "Vorschaubild",
    "Maximum upload file size: 12MB. Recommended file size for images is <500KB.":
        "Maximale Dateigröße: 12 MB. Empfohlene Größe für Bilder: unter 500 KB.",
    Preview: "Vorschau",
    "News article": "Beitrag",
    "The news article's address under /news. Leave empty to make one from the title.":
        "Die Adresse des Beitrags unter /news. Leer lassen, um sie aus dem Titel zu erstellen.",
    "Published At": "Veröffentlicht am",
    Author: "Autor",
    Excerpt: "Auszug",
    Event: "Veranstaltung",
    Events: "Veranstaltungen",
    "The event's address under /events. Leave empty to make one from the title.":
        "Die Adresse der Veranstaltung unter /events. Leer lassen, um sie aus dem Titel zu erstellen.",
    "Starts At": "Beginn",
    "Ends At": "Ende",
    "All Day": "Ganztägig",
    Repeats: "Wiederholt sich",
    Frequency: "Häufigkeit",
    Starts: "Beginn",
    Ends: "Ende",
    "Before the start for one that ends the next day.":
        "Vor dem Beginn, wenn sie am nächsten Tag endet.",
    From: "Ab",
    "Leave empty to keep repeating.":
        "Leer lassen, um ohne Ende zu wiederholen.",
    "Every week": "Jede Woche",
    "Every month": "Jeden Monat",
    "Week of the month": "Woche im Monat",
    First: "Erste",
    Second: "Zweite",
    Third: "Dritte",
    Fourth: "Vierte",
    Last: "Letzte",
    Days: "Tage",
    Monday: "Montag",
    Tuesday: "Dienstag",
    Wednesday: "Mittwoch",
    Thursday: "Donnerstag",
    Friday: "Freitag",
    Saturday: "Samstag",
    Sunday: "Sonntag",
    Until: "Bis",
    "Skipped dates": "Ausgelassene Termine",
    "Skipped date": "Ausgelassener Termin",
    "Days it doesn't happen, e.g. a holiday.":
        "Tage, an denen sie nicht stattfindet, z. B. ein Feiertag.",
    Date: "Datum",
    Summary: "Zusammenfassung",
    Resort: "Skigebiet",
    "The amenity's address under /amenities. Leave empty to make one from the title.":
        "Die Adresse der Einrichtung unter /amenities. Leer lassen, um sie aus dem Titel zu erstellen.",
    "Shown in directories. Leave empty to use the description from MtnManager.":
        "Wird in Verzeichnissen angezeigt. Leer lassen, um die Beschreibung aus MtnManager zu verwenden.",
    "Leave empty to use the photo from MtnManager.":
        "Leer lassen, um das Foto aus MtnManager zu verwenden.",
    "Leave the link empty to use the amenity's booking link from MtnManager, with this text in place of Book now.":
        "Lassen Sie den Link leer, um den Buchungslink der Einrichtung aus MtnManager zu verwenden, mit diesem Text statt „Jetzt buchen“.",
    "Show Hours": "Öffnungszeiten anzeigen",
    "More content": "Weitere Inhalte",
    Program: "Angebot",
    Programs: "Angebote",
    "The program's address under /programs. Leave empty to make one from the title.":
        "Die Adresse des Angebots unter /programs. Leer lassen, um sie aus dem Titel zu erstellen.",
    "Minimum age": "Mindestalter",
    "Maximum age": "Höchstalter",
    Levels: "Niveaus",
    "Leave empty to show no levels.":
        "Leer lassen, um keine Niveaus anzuzeigen.",
    "Leave empty if it runs all year. Programs lists can show one season's.":
        "Leer lassen, wenn es das ganze Jahr stattfindet. Angebotslisten können die Angebote einer Saison zeigen.",
    Sports: "Sportarten",
    "Leave empty if it isn't for one sport.":
        "Leer lassen, wenn es nicht für eine bestimmte Sportart ist.",
    Ski: "Ski",
    Snowboard: "Snowboard",
    "Cross-country": "Langlauf",
    "Mountain bike": "Mountainbike",
    "How long it lasts, e.g. 2 hours or 3 days.":
        "Wie lange es dauert, z. B. 2 Stunden oder 3 Tage.",
    Schedule: "Termine",
    "When it runs, e.g. Saturdays, Jan 10 – Feb 14, 9am–3pm.":
        "Wann es stattfindet, z. B. samstags, 10. Jan. – 14. Feb., 9–15 Uhr.",
    "First time": "Ohne Vorkenntnisse",
    Beginner: "Anfänger",
    Intermediate: "Fortgeschrittene",
    Advanced: "Könner",
    Expert: "Experten",
    Duration: "Dauer",
    "Shown in program lists.": "Wird in Angebotslisten angezeigt.",
    Prices: "Preise",
    Optional: "Optional",
    Price: "Preis",
    "Leave empty for a single price.": "Leer lassen bei nur einem Preis.",
    Amount: "Betrag",
    "Prices Vary": "Preise variieren",
    'Prices change by date or demand: shows "From" before each price.':
        "Preise ändern sich nach Datum oder Nachfrage: zeigt „ab“ vor jedem Preis.",
    "Price Note": "Preishinweis",
    Per: "Pro",
    "Shown after each price, e.g. $55 per day.":
        "Wird nach jedem Preis angezeigt, z. B. 55 € pro Tag.",
    Day: "Tag",
    Hour: "Stunde",
    Person: "Person",
    Night: "Nacht",
    Week: "Woche",
    "Book Link": "Buchungslink",
    "The label defaults to Book now.":
        "Die Standardbeschriftung ist Jetzt buchen.",
    Product: "Produkt",
    Badge: "Badge",
    "Highlights the product, e.g. Best value or Ends Oct 15.":
        "Hebt das Produkt hervor, z. B. Bester Preis oder Bis 15. Okt.",
    Features: "Leistungen",
    Feature: "Leistung",
    Job: "Stelle",
    "The job's address under /jobs. Leave empty to make one from the title.":
        "Die Adresse der Stelle unter /jobs. Leer lassen, um sie aus dem Titel zu erstellen.",
    Department: "Abteilung",
    "Lists group jobs by department.":
        "Listen gruppieren Stellen nach Abteilung.",
    "Employment Type": "Anstellungsart",
    "Full-time": "Vollzeit",
    "Part-time": "Teilzeit",
    Seasonal: "Saisonstelle",
    Internship: "Praktikum",
    Volunteer: "Ehrenamt",
    "Leave empty for the resort's address.":
        "Leer lassen für die Adresse des Skigebiets.",
    Pay: "Vergütung",
    "For example $18–$22 per hour. Some states require a range.":
        "Zum Beispiel 15–18 € pro Stunde. Manche Rechtsordnungen verlangen eine Spanne.",
    "Closes At": "Bewerbungsschluss",
    "The last day to apply. Leave empty to keep it open.":
        "Der letzte Tag für Bewerbungen. Leer lassen, um sie offen zu halten.",
    "Shown in job lists.": "Wird in Stellenlisten angezeigt.",
    "Apply link": "Bewerbungslink",
    "Your application form, or mailto:jobs@yourresort.com.":
        "Ihr Bewerbungsformular oder mailto:jobs@ihrskigebiet.de.",
    Images: "Bilder",
    Files: "Dateien",
    Alt: "Alternativtext",
    Document: "Dokument",
    Documents: "Dokumente",
    "Leave empty to use the file's name.":
        "Leer lassen, um den Dateinamen zu verwenden.",
    Font: "Schrift",
    Fonts: "Schriften",
    Folder: "Ordner",
    Folders: "Ordner",
    User: "Benutzer",
    Users: "Benutzer",
    Role: "Rolle",
    View: "Lesen",
    Edit: "Bearbeiten",
    Manage: "Verwalten",
    "View: sees everything, drafts too, and changes nothing. Edit: also writes and publishes pages and content. Manage: also changes site settings, the header and footer, fonts, redirects and users.":
        "Lesen: sieht alles, auch Entwürfe, und ändert nichts. Bearbeiten: schreibt und veröffentlicht außerdem Seiten und Inhalte. Verwalten: ändert außerdem die Website-Einstellungen, Kopfbereich und Fußzeile, Schriften, Weiterleitungen und Benutzer.",
    "Single sign-on ID": "Single-Sign-On-ID",
    "Set when this user signs in with single sign-on. Their email, name, password and role come from there and can't be changed here.":
        "Wird gesetzt, wenn sich dieser Benutzer per Single Sign-On anmeldet. Seine E-Mail-Adresse, sein Name, sein Passwort und seine Rolle kommen von dort und können hier nicht geändert werden.",
    Site: "Website",
    Redirect: "Weiterleitung",
    Redirects: "Weiterleitungen",
    "The old address, e.g. /about-us or a full URL from your old site. Query strings are ignored.":
        "Die alte Adresse, z. B. /ueber-uns oder eine vollständige URL Ihrer alten Website. Query-Strings werden ignoriert.",
    Type: "Typ",
    "Permanent (301) for pages that moved for good, so search engines update their links.":
        "Dauerhaft (301) für endgültig verschobene Seiten, damit Suchmaschinen ihre Links aktualisieren.",
    "301 - Permanent": "301 - Dauerhaft",
    "302 - Temporary": "302 - Vorübergehend",
    "Site settings": "Website-Einstellungen",
    "Site Name": "Name der Website",
    "Other languages": "Weitere Sprachen",
    "Publish the site in these too, besides English. Their pages are at /fr, /de and so on; text that isn't translated shows in English.":
        "Die Website zusätzlich zu Englisch auch in diesen Sprachen veröffentlichen. Ihre Seiten liegen unter /fr, /de usw.; nicht übersetzter Text erscheint auf Englisch.",
    Timezone: "Zeitzone",
    "Event dates and times are shown in this zone. Set from MtnManager when the site is created.":
        "Datum und Uhrzeit von Veranstaltungen werden in dieser Zone angezeigt. Wird beim Erstellen der Website aus MtnManager übernommen.",
    Currency: "Währung",
    "Let visitors switch between metric and imperial":
        "Besuchern den Wechsel zwischen metrisch und imperial erlauben",
    Contact: "Kontakt",
    "Shown in the footer and the Map and directions block, and used for directions.":
        "Wird in der Fußzeile und im Block Karte und Anfahrt angezeigt und für die Route verwendet.",
    "Street address": "Straße und Hausnummer",
    "City or town": "Ort",
    "State or province": "Bundesland, Kanton oder Region",
    "For example MT or BC.": "Zum Beispiel BY oder VS.",
    "ZIP or postal code": "Postleitzahl",
    Country: "Land",
    "Two letters, e.g. US or CA. Not shown on the site.":
        "Zwei Buchstaben, z. B. DE oder AT. Wird auf der Website nicht angezeigt.",
    "Emergency phone": "Notrufnummer",
    "Ski patrol or the number to call for an emergency on the mountain.":
        "Pistenrettung oder die Nummer für Notfälle am Berg.",
    "Social media": "Soziale Medien",
    Account: "Konto",
    Accounts: "Konten",
    Platform: "Plattform",
    "Mobile app": "Mobile App",
    "App Store link": "App-Store-Link",
    "Google Play link": "Google-Play-Link",
    Seasons: "Saisons",
    'Each season can have its own home page. Header navigation items set to "Winter only" or "Summer only" appear in that season.':
        "Jede Saison kann eine eigene Startseite haben. Navigationseinträge im Kopfbereich mit „Nur Winter“ oder „Nur Sommer“ erscheinen in dieser Saison.",
    "While the resort is closed between seasons, the site shows the season that just ended for 14 days, then the next one.":
        "Ist das Skigebiet zwischen den Saisons geschlossen, zeigt die Website 14 Tage lang die gerade beendete Saison, danach die nächste.",
    "Follow the resort's current season":
        "Aktueller Saison des Skigebiets folgen",
    Winter: "Winter",
    Summer: "Sommer",
    "Winter home page": "Startseite Winter",
    "Summer home page": "Startseite Sommer",
    "Leave empty to show the winter home page all year.":
        "Leer lassen, um die Startseite Winter das ganze Jahr zu zeigen.",
    "Show a season switcher in the footer":
        "Saisonwechsler in der Fußzeile anzeigen",
    "Lets visitors switch to the other season's header navigation, e.g. to plan a summer trip in winter.":
        "Lässt Besucher zur Navigation der anderen Saison wechseln, z. B. um im Winter einen Sommerurlaub zu planen.",
    "Logos and icons": "Logos und Symbole",
    Favicon: "Favicon",
    "The icon in browser tabs and bookmarks. A square PNG, SVG or ICO, at least 48 × 48 pixels.":
        "Das Symbol in Browser-Tabs und Lesezeichen. Ein quadratisches PNG, SVG oder ICO, mindestens 48 × 48 Pixel.",
    "Home screen icon": "Symbol für den Startbildschirm",
    "A square PNG, 180 × 180 pixels, without transparency. Without one, the favicon is used, if it's a PNG.":
        "Ein quadratisches PNG, 180 × 180 Pixel, ohne Transparenz. Ohne dieses wird das Favicon verwendet, wenn es ein PNG ist.",
    "Sharing image": "Bild zum Teilen",
    "Shown when a page without its own image is shared on social media or in a message. 1200 × 630 pixels works best.":
        "Wird angezeigt, wenn eine Seite ohne eigenes Bild in sozialen Medien oder einer Nachricht geteilt wird. Am besten 1200 × 630 Pixel.",
    Theme: "Theme",
    Primary: "Primärfarbe",
    "Buttons, links, headings, and sections.":
        "Schaltflächen, Links, Überschriften und Abschnitte.",
    "The header and its menus, the hero, and page headers.":
        "Der Kopfbereich und seine Menüs, der Hero-Bereich und Seitenköpfe.",
    "Stands out against the primary: the header button, the alert banner, the conditions card, badges and footer headings.":
        "Hebt sich von der Primärfarbe ab: die Schaltfläche im Kopfbereich, das Hinweisbanner, die Karte mit den Verhältnissen, Badges und Überschriften der Fußzeile.",
    "Dark sections": "Dunkle Abschnitte",
    "The footer and the status bar. White text goes on it.":
        "Die Fußzeile und die Statusleiste. Darauf steht weißer Text.",
    "Background behind every page.": "Hintergrund hinter jeder Seite.",
    "Body text on the background.": "Fließtext auf dem Hintergrund.",
    "Color variety": "Farbvielfalt",
    "Four-color palette": "Palette mit vier Farben",
    "Accent color only": "Nur Akzentfarbe",
    "How colored blocks and figures across the site are drawn, such as quick links, stats and the snow report. Four-color palette cycles through the colors below; Accent color only uses the accent for all of them.":
        "Wie farbige Blöcke und Werte auf der Website dargestellt werden, etwa Schnelllinks, Kennzahlen und der Schneebericht. „Palette mit vier Farben“ wechselt durch die Farben unten; „Nur Akzentfarbe“ verwendet für alle die Akzentfarbe.",
    Palette: "Palette",
    "Palette 1": "Palette 1",
    "Palette 2": "Palette 2",
    "Palette 3": "Palette 3",
    "Palette 4": "Palette 4",
    "Dark mode": "Dunkelmodus",
    "Light only": "Nur hell",
    "Follow the visitor's device": "Dem Gerät der Besucher folgen",
    "For visitors whose device is set to dark. The header, hero and Brand color sections keep your brand colors.":
        "Für Besucher, deren Gerät auf dunkel eingestellt ist. Kopfbereich, Hero und Abschnitte mit Markenfarbe behalten Ihre Markenfarben.",
    "Dark mode colors": "Farben im Dunkelmodus",
    "Background behind every page, in dark mode.":
        "Hintergrund hinter jeder Seite, im Dunkelmodus.",
    "Body text on the dark background.":
        "Fließtext auf dem dunklen Hintergrund.",
    "Dark mode variant of your primary color.":
        "Variante Ihrer Primärfarbe für den Dunkelmodus.",
    Headings: "Überschriften",
    "Barlow Condensed (default)": "Barlow Condensed (Standard)",
    "Your own font": "Eigene Schrift",
    "Body text": "Fließtext",
    "Inter (default)": "Inter (Standard)",
    "Heading font file": "Schriftdatei für Überschriften",
    "One file, in the weight headings should be.":
        "Eine Datei, in der Strichstärke der Überschriften.",
    "Headings in all caps": "Überschriften in Großbuchstaben",
    "Body font file": "Schriftdatei für Fließtext",
    "The regular weight. A variable font covers every weight on its own.":
        "Die normale Strichstärke. Eine variable Schrift deckt allein alle Stärken ab.",
    "Bold font file": "Schriftdatei für Fett",
    "Without it, the regular file is used for bold text too.":
        "Ohne sie wird die normale Datei auch für fetten Text verwendet.",
    "Custom CSS": "Eigenes CSS",
    "Added to every page after the theme, for what the settings above don't cover. Select elements by their data-block, data-metric and data-tone attributes, and change the --mtn-* custom properties. Avoid class names: they can change when MtnCMS is updated.":
        "Wird nach dem Theme jeder Seite hinzugefügt, für alles, was die Einstellungen oben nicht abdecken. Wählen Sie Elemente über ihre Attribute data-block, data-metric und data-tone aus und ändern Sie die Custom Properties --mtn-*. Vermeiden Sie Klassennamen: Sie können sich bei einem Update von MtnCMS ändern.",
    "Analytics and verification": "Analyse und Verifizierung",
    "Enter the ID, like G-ABC123XYZ or GTM-ABC1234. For Search Console and Bing, paste the code or the whole <meta> tag they give you.":
        "Geben Sie die ID ein, etwa G-ABC123XYZ oder GTM-ABC1234. Für Search Console und Bing fügen Sie den Code oder das ganze <meta>-Tag ein, das Sie dort erhalten.",
    "Google Analytics measurement ID": "Google Analytics-Mess-ID",
    "Google Tag Manager container ID": "Google Tag Manager-Container-ID",
    "Google Search Console verification":
        "Verifizierung für Google Search Console",
    "Bing Webmaster Tools verification":
        "Verifizierung für Bing Webmaster Tools",
    "Hide Attribution": "Hinweis ausblenden",
    Header: "Kopfbereich",
    "Nav Items": "Navigationseinträge",
    Item: "Eintrag",
    "Show in": "Anzeigen im",
    Always: "Immer",
    "Winter only": "Nur Winter",
    "Summer only": "Nur Sommer",
    Menu: "Menü",
    "Menu items": "Menüeinträge",
    "Menu item": "Menüeintrag",
    "Header button": "Schaltfläche im Kopfbereich",
    "Alert banner": "Hinweisbanner",
    "A message across the top of every page, such as a road closure or a pass deadline. Leave the message empty to hide it.":
        "Eine Meldung oben auf jeder Seite, etwa eine Straßensperrung oder eine Frist für Saisonkarten. Leer lassen, um sie auszublenden.",
    Message: "Meldung",
    Style: "Stil",
    Alert: "Warnung",
    "Status bar": "Statusleiste",
    "Show status bar": "Statusleiste anzeigen",
    "Today's hours and featured link (e.g. mountain report) shown above the nav bar, on every page.":
        "Die heutigen Öffnungszeiten und ein hervorgehobener Link (z. B. der Bergbericht) über der Navigationsleiste, auf jeder Seite.",
    "Hours link": "Link der Öffnungszeiten",
    Footer: "Fußzeile",
    "Shown above the footer on every page.":
        "Wird auf jeder Seite über der Fußzeile angezeigt.",
    Menus: "Menüs",
    "Show copyright": "Copyright anzeigen",
    Copyright: "Copyright",
    "Shown after © and the year. Leave empty for your site's name and All rights reserved.":
        "Erscheint nach © und dem Jahr. Leer lassen für den Namen Ihrer Website und Alle Rechte vorbehalten.",
    "Copyright links": "Copyright-Links",
    'Show "Powered by MtnCMS" badge':
        "Badge „Bereitgestellt von MtnCMS“ anzeigen",
    "Data moves": "Datenmigrationen",
    Applied: "Angewendet",
    "Event dates and times are shown in this zone.":
        "Datum und Uhrzeit von Veranstaltungen werden in dieser Zone angezeigt.",
    "Conditions report, Hours, Powder alerts sign-up, Mountain highlights, Parking status, Amenities directory and Hotel booking need live resort data from MtnManager. This site isn't connected to MtnManager, so they aren't offered.":
        "Schnee- und Pistenbericht, Öffnungszeiten, Anmeldung zum Schneealarm, Highlights am Berg, Parkplatzstatus, Einrichtungsverzeichnis und Hotelbuchung brauchen Live-Daten des Skigebiets aus MtnManager. Diese Website ist nicht mit MtnManager verbunden, deshalb werden sie nicht angeboten.",

    "Hotel booking": "Hotelbuchung",
    "Hotel bookings": "Hotelbuchungen",
    "Leave empty for Book your stay.": "Leer lassen für „Aufenthalt buchen“.",
    "The hotel to book, from its booking link in the resort's live data. Shows nothing while it has none.":
        "Das zu buchende Hotel, mit seinem Buchungslink aus den Live-Daten des Skigebiets. Ohne Link wird nichts angezeigt.",
    Buttons: "Schaltflächen",
    "The second is the quieter one.": "Die zweite ist die unauffälligere.",
    // Validation messages
    "Use lowercase letters, numbers and dashes, e.g. trail-map.":
        "Verwenden Sie Kleinbuchstaben, Ziffern und Bindestriche, z. B. pistenplan.",
    "This address is already taken. Choose another.":
        "Diese Adresse ist bereits vergeben. Wählen Sie eine andere.",
    "Choose which week of the month.": "Wähle die Woche im Monat.",
    "Choose how often it repeats.": "Wähle, wie oft sie sich wiederholt.",
    "Choose at least one day.": "Wähle mindestens einen Tag.",
    "Choose when it starts.": "Wähle, wann sie beginnt.",
    "Choose the first day.": "Wähle den ersten Tag.",
    "The last day must be after the first.":
        "Der letzte Tag muss nach dem ersten liegen.",
    "Another user already has this email address.":
        "Ein anderer Benutzer hat bereits diese E-Mail-Adresse.",
    '"home" is the home page\'s address. Give this page another one.':
        "„home“ ist die Adresse der Startseite. Geben Sie dieser Seite eine andere.",
    "Choose the page to link to.":
        "Wählen Sie die Seite, auf die verlinkt wird.",
    "An image or card in the text is no longer there. Remove it, or choose it again.":
        "Ein Bild oder eine Karte im Text ist nicht mehr vorhanden. Entfernen Sie es oder wählen Sie es erneut aus.",
    "Enter a URL.": "Geben Sie eine URL ein.",
    "Choose up to {count}.": "Wählen Sie höchstens {count}.",
    "Enter the link's text.": "Geben Sie den Linktext ein.",
    "Use a full https:// URL, a path like /conditions, or a mailto: or tel: link.":
        "Verwenden Sie eine vollständige https://-URL, einen Pfad wie /conditions oder einen mailto:- oder tel:-Link.",
    "Use a full https:// URL or a mailto: address.":
        "Verwenden Sie eine vollständige https://-URL oder eine mailto:-Adresse.",
    "Use the form's full https:// URL.":
        "Verwenden Sie die vollständige https://-URL des Formulars.",
    "Use the page's full https:// URL.":
        "Verwenden Sie die vollständige https://-URL der Seite.",
    "Paste a link to a YouTube or Vimeo video.":
        "Fügen Sie einen Link zu einem YouTube- oder Vimeo-Video ein.",
    "Paste a link to the place on Google Maps.":
        "Fügen Sie einen Link zum Ort in Google Maps ein.",
    "CSS can't contain <. Write it as \\3c inside a string.":
        "CSS darf kein < enthalten. Schreiben Sie es in einem String als \\3c.",
    "Keep it under 50,000 characters.": "Höchstens 50.000 Zeichen.",
    "Couldn't find the place this link is for. Open it in Google Maps and copy the link from the address bar.":
        "Der Ort zu diesem Link wurde nicht gefunden. Öffnen Sie ihn in Google Maps und kopieren Sie den Link aus der Adressleiste.",
    "Use the full address, starting with https://":
        "Verwenden Sie die vollständige Adresse, beginnend mit https://",
    "Use the link to the app's page in the App Store, starting with https://apps.apple.com/":
        "Verwenden Sie den Link zur Seite der App im App Store, beginnend mit https://apps.apple.com/",
    "Use the link to the app's page on Google Play, starting with https://play.google.com/store/apps/details?id=":
        "Verwenden Sie den Link zur Seite der App bei Google Play, beginnend mit https://play.google.com/store/apps/details?id=",
    "Add at least one menu item.":
        "Fügen Sie mindestens einen Menüeintrag hinzu.",
    "Choose a trail map.": "Wählen Sie einen Pistenplan.",
    "Upload the trail map.": "Laden Sie den Pistenplan hoch.",
    "Choose the winter home page.": "Wählen Sie die Startseite Winter.",
    "Enter the image's full address, starting with https://.":
        "Geben Sie die vollständige Adresse des Bilds ein, beginnend mit https://.",
    "Give the camera a name.": "Geben Sie der Kamera einen Namen.",
    "The home page always shows the home page; redirect from another address.":
        "Die Startseite zeigt immer die Startseite; leiten Sie von einer anderen Adresse weiter.",
    "Upload a font file, or choose one of the bundled fonts.":
        "Laden Sie eine Schriftdatei hoch oder wählen Sie eine der mitgelieferten Schriften.",
    "Use a darker color: white text goes on it.":
        "Verwenden Sie eine dunklere Farbe: darauf steht weißer Text.",
    "Use a hex color like #1d4ed8.":
        "Verwenden Sie eine Hex-Farbe wie #1d4ed8.",
    "Use a PNG, SVG or ICO file.":
        "Verwenden Sie eine PNG-, SVG- oder ICO-Datei.",
    "Use an icon at least 48 × 48 pixels.":
        "Verwenden Sie ein Symbol mit mindestens 48 × 48 Pixeln.",
    "Use a PNG file: iOS takes no other kind.":
        "Verwenden Sie eine PNG-Datei: iOS akzeptiert kein anderes Format.",
    "Use an icon at least 180 × 180 pixels.":
        "Verwenden Sie ein Symbol mit mindestens 180 × 180 Pixeln.",
    "Use a file under 256 KB: it's an icon.":
        "Verwenden Sie eine Datei unter 256 KB: Es ist ein Symbol.",
    "Use a square icon.": "Verwenden Sie ein quadratisches Symbol.",
    "Use a two-letter country code, e.g. US or CA.":
        "Verwenden Sie einen zweistelligen Ländercode, z. B. DE oder AT.",
    "Use an IANA time zone, e.g. America/Denver.":
        "Verwenden Sie eine IANA-Zeitzone, z. B. Europe/Berlin.",
    "Enter a Google Analytics 4 measurement ID, like G-ABC123XYZ.":
        "Geben Sie eine Google Analytics 4-Mess-ID ein, wie G-ABC123XYZ.",
    "Enter a Google Tag Manager container ID, like GTM-ABC1234.":
        "Geben Sie eine Google Tag Manager-Container-ID ein, wie GTM-ABC1234.",
    "Enter the content of Google's verification tag.":
        "Geben Sie den Inhalt des Verifizierungs-Tags von Google ein.",
    "Enter the content of Bing's verification tag.":
        "Geben Sie den Inhalt des Verifizierungs-Tags von Bing ein.",

    // The admin components and the endpoints they call
    "Pick a color": "Farbe wählen",
    "Pick a color: {name}": "Farbe wählen: {name}",
    Reset: "Zurücksetzen",
    Default: "Standard",
    "Same as {name}": "Wie {name}",
    "Back to the default, {color}": "Zurück zum Standard, {color}",
    "Back to {name}, {color}": "Zurück zu {name}, {color}",
    "Text on this color": "Text auf dieser Farbe",
    "Headings and links on the background":
        "Überschriften und Links auf dem Hintergrund",
    "Body text on the background": "Fließtext auf dem Hintergrund",
    "Muted text on the background": "Gedämpfter Text auf dem Hintergrund",
    "Body text on cards": "Fließtext auf Karten",
    "Muted text on cards": "Gedämpfter Text auf Karten",
    "Headings and links on cards": "Überschriften und Links auf Karten",
    "Muted text and cards on this color":
        "Gedämpfter Text und Karten auf dieser Farbe",
    "{use}: {ratio}:1. Aim for at least {aim}:1, with a slightly darker shade.":
        "{use}: {ratio}:1. Ziel ist mindestens {aim}:1, mit einem etwas dunkleren Farbton.",
    "{use}: {ratio}:1. Aim for at least {aim}:1, with a slightly lighter shade.":
        "{use}: {ratio}:1. Ziel ist mindestens {aim}:1, mit einem etwas helleren Farbton.",
    "{use}: {ratio}:1. Aim for at least {aim}:1.":
        "{use}: {ratio}:1. Ziel ist mindestens {aim}:1.",
    "Loading…": "Wird geladen …",
    "Choose one": "Auswählen",
    "Missing: {value}": "Nicht gefunden: {value}",
    "Choose an amenity or type a location":
        "Einrichtung auswählen oder Ort eingeben",
    'Use "{text}"': "„{text}“ verwenden",
    "Couldn't load the list: {message}":
        "Die Liste konnte nicht geladen werden: {message}",
    "This one no longer exists in the resort's data, so it won't show on the site. Pick another one.":
        "Dieser Eintrag existiert in den Daten des Skigebiets nicht mehr und erscheint daher nicht auf der Website. Wählen Sie einen anderen.",
    "Couldn't reach {source}": "{source} ist nicht erreichbar",
    "Sync from {source}": "Aus {source} synchronisieren",
    "Syncing…": "Wird synchronisiert …",
    "Couldn't sync amenities: {message}":
        "Einrichtungen konnten nicht synchronisiert werden: {message}",
    "Amenities are up to date with {source}.":
        "Die Einrichtungen sind auf dem Stand von {source}.",
    "Added as drafts: {names}. Publish them when they're ready.":
        "Als Entwürfe hinzugefügt: {names}. Veröffentlichen Sie sie, wenn sie fertig sind.",
    "Renamed in {source}: {names}. Their titles here weren't changed.":
        "In {source} umbenannt: {names}. Ihre Titel hier wurden nicht geändert.",
    "No longer in {source}, so hidden from directories: {names}.":
        "Nicht mehr in {source}, daher in Verzeichnissen ausgeblendet: {names}.",
    "Theme preview": "Theme-Vorschau",
    "Theme preview in dark mode": "Theme-Vorschau im Dunkelmodus",
    "Header button · Accent": "Schaltfläche im Kopfbereich · Akzent",
    "Headings · Primary": "Überschriften · Primärfarbe",
    "Body text · Text, on the Background, with":
        "Fließtext · Text, auf dem Hintergrund, mit",
    "a link": "einem Link",
    "Button · Primary": "Schaltfläche · Primärfarbe",
    "Highlight · Accent": "Hervorhebung · Akzent",
    "Footer and dark sections": "Fußzeile und dunkle Abschnitte",
    "Footer headings · Accent": "Überschriften der Fußzeile · Akzent",
    "The site needs someone with the Manage role. Give it to someone else first.":
        "Die Website braucht jemanden mit der Rolle Verwalten. Geben Sie sie zuerst jemand anderem.",
    or: "oder",
    "Sign in with {name}": "Mit {name} anmelden",
    "Your {name} account doesn't have access to this site. Ask a manager there to give you a role with website access.":
        "Ihr {name}-Konto hat keinen Zugriff auf diese Website. Bitten Sie dort eine verantwortliche Person, Ihnen eine Rolle mit Website-Zugriff zu geben.",
    "Couldn't sign in with {name}. Try again.":
        "Anmeldung mit {name} fehlgeschlagen. Versuchen Sie es erneut.",
    "This account signs in with {name}.":
        "Dieses Konto meldet sich mit {name} an.",
    "This user signs in with {name}. Manage their email, name, password and role there.":
        "Dieser Benutzer meldet sich mit {name} an. Verwalten Sie dort seine E-Mail-Adresse, seinen Namen, sein Passwort und seine Rolle.",
    "Open {name}": "{name} öffnen",
    "Connect this site to {name} so it shows changes to the conditions report as soon as they're made, and your team can sign in with their {name} accounts. Then set the client ID and secret it gives you in the site's configuration.":
        "Verbinden Sie diese Website mit {name}, damit sie Änderungen am Schnee- und Pistenbericht sofort zeigt und Ihr Team sich mit seinen {name}-Konten anmelden kann. Tragen Sie danach die Client-ID und das Secret, die Sie dort erhalten, in die Konfiguration der Website ein.",
    "Connect to {name}": "Mit {name} verbinden",
    Dismiss: "Ausblenden",
    "This site can't send email, so it can't reset passwords. Ask someone with the Manage role to set a new password for you.":
        "Diese Website kann keine E-Mails senden und daher keine Passwörter zurücksetzen. Bitten Sie jemanden mit der Rolle Verwalten, Ihnen ein neues Passwort zu setzen.",
    "This is a demo, so changes aren't saved.":
        "Dies ist eine Demo, daher werden Änderungen nicht gespeichert.",
    "Redirect the old address": "Alte Adresse weiterleiten",
    "Visitors to {address} go to the new address once you publish.":
        "Besucher von {address} gelangen nach dem Veröffentlichen zur neuen Adresse.",
    "Uses the title": "Verwendet den Titel",
    "Uses the excerpt": "Verwendet den Auszug",
    "Uses the summary": "Verwendet die Zusammenfassung",
    "Uses the image": "Verwendet das Bild",
    "Uses the site's sharing image":
        "Verwendet das Bild zum Teilen der Website",
};
