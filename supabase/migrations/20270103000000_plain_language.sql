-- Quest texts in plain everyday language.
-- Only texts that still have their original wording change; edits from the admin area stay.

update public.quest_translations t set title = v.title, description = v.description
from (values
  ('easy-new-street', 'de', 'Geh eine Straße entlang, in der du noch nie warst. Fotografiere das Detail, das dir als Erstes auffällt.', 'Neue Straße', 'Geh durch eine Straße, in der du noch nie warst, und fotografier, was dir dort auffällt.'),
  ('easy-new-street', 'en', 'Walk down a street you have never been on. Take a photo of the first detail that catches your eye.', 'New street', 'Walk down a street you have never been on and photograph whatever stands out.'),
  ('easy-new-cafe', 'de', 'Trink deinen Kaffee oder Tee heute an einem Ort, an dem du noch nie warst.', 'Neues Café', 'Hol dir einen Kaffee oder Tee in einem Café, in dem du noch nie warst.'),
  ('easy-new-cafe', 'en', 'Have your coffee or tea today somewhere you have never been before.', 'New café', 'Get a coffee or tea at a café you have never been to.'),
  ('easy-look-up', 'de', 'Finde auf deinem Weg die schönste Fassade, den schönsten Erker oder das schönste Dach.', 'Schau nach oben', 'Such unterwegs das Haus mit dem schönsten Dach.'),
  ('easy-look-up', 'en', 'Find the most beautiful facade, bay window or roof on your way.', 'Look up', 'Find the house with the best roof on your way.'),
  ('easy-park-bench', 'de', 'Setz dich fünf Minuten auf eine Parkbank, ohne aufs Handy zu schauen. Erst danach das Foto.', 'Fünf Minuten Bank', 'Setz dich fünf Minuten auf eine Parkbank und lass das Handy in der Tasche. Danach machst du das Foto.'),
  ('easy-park-bench', 'en', 'Sit on a park bench for five minutes without looking at your phone. Take the photo afterwards.', 'Five minute bench', 'Sit on a park bench for five minutes with your phone in your pocket. Take the photo afterwards.'),
  ('easy-street-art', 'de', 'Finde ein Graffiti, ein Wandbild oder einen Sticker, der dir gefällt.', 'Street Art', 'Such ein Graffiti oder einen Sticker, der dir gefällt.'),
  ('easy-street-art', 'en', 'Find a graffiti, mural or sticker you like.', 'Street art', 'Find some graffiti or a sticker you like.'),
  ('vie-naschmarkt', 'de', 'Geh über den Naschmarkt und probier etwas, das du noch nie gegessen hast.', 'Naschmarkt', 'Kauf dir am Naschmarkt etwas zu essen, das du noch nie probiert hast.'),
  ('vie-naschmarkt', 'en', 'Walk across the Naschmarkt and try something you have never eaten before.', 'Naschmarkt', 'Buy something to eat at the Naschmarkt that you have never tried.'),
  ('vie-donauinsel', 'de', 'Geh mindestens 20 Minuten an der Donau entlang. Fotografiere den Fluss, nicht die Leute.', 'Donauinsel', 'Geh auf der Donauinsel 20 Minuten am Wasser entlang.'),
  ('vie-donauinsel', 'en', 'Walk along the Danube for at least 20 minutes. Photograph the river, not the people.', 'Danube Island', 'Walk along the water on the Danube Island for 20 minutes.'),
  ('vie-gloriette', 'de', 'Steig im Schlosspark Schönbrunn hinauf zur Gloriette und genieß den Blick über die Stadt.', 'Rauf zur Gloriette', 'Geh im Schlosspark Schönbrunn bis ganz rauf zur Gloriette und fotografier die Aussicht.'),
  ('vie-gloriette', 'en', 'Climb up to the Gloriette in Schönbrunn Palace park and enjoy the view over the city.', 'Up to the Gloriette', 'Walk all the way up to the Gloriette in the Schönbrunn park and photograph the view.'),
  ('graz-uhrturm', 'de', 'Nimm die Stufen auf den Schlossberg bis zum Uhrturm. Wer den Lift nimmt, schummelt ein bisschen.', 'Rauf zum Uhrturm', 'Geh zu Fuß auf den Schlossberg bis zum Uhrturm. Der Lift zählt nicht.'),
  ('graz-uhrturm', 'en', 'Take the stairs up the Schlossberg to the clock tower. Taking the lift is a little bit of cheating.', 'Up to the clock tower', 'Walk up the Schlossberg to the clock tower. The lift does not count.'),
  ('graz-murinsel', 'de', 'Geh auf die Murinsel und hör dem Fluss eine Minute lang zu.', 'Murinsel', 'Geh auf die Murinsel und fotografier von dort aus die Mur.'),
  ('graz-murinsel', 'en', 'Go to the Murinsel and listen to the river for one minute.', 'Murinsel', 'Go to the Murinsel and photograph the river from there.'),
  ('explore-tram-end', 'de', 'Fahr mit einer Straßenbahn bis zur Endstation und erkunde zehn Minuten die Gegend.', 'Endstation', 'Fahr mit der Straßenbahn bis zur Endstation und schau dich dort zehn Minuten um.'),
  ('explore-tram-end', 'en', 'Ride a tram to the last stop and explore the area for ten minutes.', 'Last stop', 'Take a tram to the last stop and look around for ten minutes.'),
  ('social-ask-tip', 'de', 'Frag jemanden in einem kleinen Geschäft nach dem Lieblingsort im Bezirk und geh hin. Fotografiere den Ort.', 'Frag nach einem Tipp', 'Frag in einem kleinen Geschäft, wo es in der Gegend am schönsten ist. Geh hin und mach dort dein Foto.'),
  ('social-ask-tip', 'en', 'Ask someone in a small shop for their favourite spot in the district, then go there. Photograph the spot.', 'Ask for a tip', 'Ask in a small shop for the nicest spot in the area. Go there and take your photo.'),
  ('social-compliment', 'de', 'Mach einer Person, die du nicht kennst, ein ehrliches Kompliment. Fotografiere danach den Ort.', 'Kompliment', 'Mach jemandem, den du nicht kennst, ein Kompliment. Fotografier danach, wo das war.'),
  ('social-compliment', 'en', 'Give an honest compliment to someone you do not know. Afterwards, take a photo of the place.', 'Compliment', 'Give someone you do not know a compliment. Then photograph where it happened.'),
  ('vie-stephansplatz-music', 'de', 'Hör am Stephansplatz einem Straßenmusiker ein ganzes Lied lang zu und applaudiere. Fotografiere den Platz, nicht die Person.', 'Straßenmusik', 'Hör am Stephansplatz jemandem ein ganzes Lied lang beim Spielen zu und klatsch am Ende. Fotografier danach den Platz.'),
  ('vie-stephansplatz-music', 'en', 'Listen to a street musician at Stephansplatz for a whole song and applaud. Photograph the square, not the person.', 'Street music', 'Listen to someone playing at Stephansplatz for a whole song and clap at the end. Then photograph the square.'),
  ('graz-hauptplatz-photo', 'de', 'Biete am Hauptplatz jemandem an, ein Foto für sie oder ihn zu machen. Dein Beweisfoto zeigt den Platz, nicht die Person.', 'Soll ich ein Foto machen?', 'Biet am Hauptplatz jemandem an, ein Foto zu machen. Für deine Quest fotografierst du danach den Platz.'),
  ('graz-hauptplatz-photo', 'en', 'Offer to take a photo for someone at the Hauptplatz. Your proof shows the square, not the person.', 'Want me to take that?', 'Offer to take a photo for someone at the Hauptplatz. For your quest, photograph the square afterwards.'),
  ('brave-open-stage', 'de', 'Geh zu einem Open Mic, Pub Quiz oder einer Tanzstunde und mach mit, statt nur zuzuschauen.', 'Mitmachen', 'Geh zu einem Pubquiz, einem Open Mic oder in eine Tanzstunde und mach mit.'),
  ('brave-open-stage', 'en', 'Go to an open mic, pub quiz or dance class and join in instead of just watching.', 'Join in', 'Go to a pub quiz, an open mic or a dance class and take part.'),
  ('brave-new-group', 'de', 'Mach bei einem kostenlosen Lauftreff, Workshop oder Sprachcafé mit, bei dem du niemanden kennst.', 'Neue Leute', 'Geh zu einem Lauftreff oder Sprachcafé, bei dem du noch niemanden kennst.'),
  ('brave-new-group', 'en', 'Join a free running group, workshop or language café where you do not know anyone.', 'New people', 'Go to a running group or language café where you do not know anyone yet.'),
  ('vie-prater-ride', 'de', 'Fahr im Prater mit einem Fahrgeschäft, vor dem du Respekt hast.', 'Prater', 'Fahr im Prater mit etwas, vor dem du ein bisschen Angst hast.'),
  ('vie-prater-ride', 'en', 'Take a ride at the Prater that you are a little scared of.', 'Prater', 'Go on a Prater ride that scares you a little.'),
  ('boss-vie-three-districts', 'de', 'Besuche an einem Tag drei Wiener Bezirke, in denen du noch nie warst. Das Beweisfoto machst du im dritten.', 'Drei Bezirke an einem Tag', 'Geh an einem Tag in drei Wiener Bezirke, in denen du noch nie warst. Das Foto machst du im dritten.'),
  ('boss-vie-three-districts', 'en', 'Visit three Vienna districts you have never been to, all in one day. Take the proof photo in the third one.', 'Three districts in one day', 'Go to three Vienna districts you have never been to, all in one day. Take the photo in the third.'),
  ('boss-graz-sunrise', 'de', 'Steh früh auf und schau dir den Sonnenaufgang vom Schlossberg aus an.', 'Sonnenaufgang am Schlossberg', 'Schau dir den Sonnenaufgang vom Schlossberg aus an.'),
  ('boss-graz-sunrise', 'en', 'Get up early and watch the sunrise from the Schlossberg.', 'Sunrise on the Schlossberg', 'Watch the sunrise from the Schlossberg.'),
  ('quo-library-light', 'de', 'Finde einen öffentlichen Lernplatz mit Tageslicht. Fotografiere den Ausblick.', 'Platz am Fenster', 'Such dir in einer Bibliothek einen Platz am Fenster und fotografier, was du draußen siehst.'),
  ('quo-library-light', 'en', 'Find a public study space with daylight. Photograph the view.', 'Window seat', 'Find a window seat in a library and photograph what you see outside.'),
  ('quo-poster', 'de', 'Finde ein öffentliches Plakat für ein Konzert, einen Film oder eine Lesung.', 'Plakat', 'Such ein Plakat für etwas, wo du wirklich hingehen würdest.'),
  ('quo-poster', 'en', 'Find a public poster for a gig, a film or a reading.', 'Poster', 'Find a poster for something you would actually go to.'),
  ('quo-city-green', 'de', 'Finde eine Pflanze, die sich zwischen Steinen durchsetzt.', 'Pflanze im Asphalt', 'Such eine Pflanze, die aus dem Asphalt oder aus einer Mauer wächst.'),
  ('quo-city-green', 'en', 'Find a plant growing between stones.', 'Plant in the pavement', 'Find a plant growing out of the pavement or a wall.'),
  ('quo-public-art', 'de', 'Finde eine Skulptur oder ein Wandbild im Freien. Zeig das Detail, das du zuerst entdeckt hast.', 'Kunst auf der Straße', 'Such draußen eine Statue oder ein Wandbild, an dem du sonst vorbeigehst.'),
  ('quo-public-art', 'en', 'Find a sculpture or mural outside. Show the first detail that caught your eye.', 'Art in the street', 'Find a statue or mural outside that you usually walk past.'),
  ('quo-campus-way', 'de', 'Geh eine neue Strecke zu deinem üblichen Lernort. Halte die schönste Ecke fest.', 'Anderer Weg', 'Geh heute einen anderen Weg zur Uni oder nach Hause und mach unterwegs ein Foto.'),
  ('quo-campus-way', 'en', 'Take a new route to your usual study spot. Capture your favourite corner.', 'Another way', 'Take a different way to uni or home today and take a photo on the way.'),
  ('quo-bench', 'de', 'Frag jemanden aus deinem Freundeskreis nach einer gemeinsamen Pause. Zeig euren Pausenplatz.', 'Pause zu zweit', 'Mach mit jemandem aus deinem Freundeskreis eine Pause. Fotografier, wo ihr sitzt.'),
  ('quo-bench', 'en', 'Invite a friend to take a break. Show where you stopped.', 'A break for two', 'Take a break with a friend. Photograph where you are sitting.'),
  ('quo-clock', 'de', 'Such draußen eine Uhr, die kein Display hat.', 'Wie spät ist es?', 'Such draußen eine Uhr mit Zeigern.'),
  ('quo-clock', 'en', 'Find an outdoor clock without a screen.', 'What time is it?', 'Find a clock with hands outside.'),
  ('quo-letter', 'de', 'Finde deinen Anfangsbuchstaben auf einem alten Ladenschild.', 'Dein Anfangsbuchstabe', 'Such deinen Anfangsbuchstaben auf einem alten Geschäftsschild.'),
  ('quo-letter', 'en', 'Find your initial on an old shop sign.', 'Your initial', 'Find your initial on an old shop sign.'),
  ('37-vienna-spot', 'de', 'Such im Ziegeldach ein Muster, das wie ein Buchstabe aussieht.', 'Stephansdom', 'Such am bunten Dach vom Stephansdom ein Muster, das wie ein Buchstabe aussieht.'),
  ('37-vienna-spot', 'en', 'Find a letter shape in the tiled roof.', 'Stephansdom', 'Find a pattern on the colourful roof of the Stephansdom that looks like a letter.'),
  ('37-graz-spot', 'de', 'Zeig die Spiegelung der Altstadt in der blauen Fassade.', 'Kunsthaus Graz', 'Fotografier, wie sich die Altstadt in der blauen Fassade spiegelt.'),
  ('37-graz-spot', 'en', 'Catch the old town reflected in the blue facade.', 'Kunsthaus Graz', 'Photograph the old town reflected in the blue facade.'),
  ('37-at-2775220-spot', 'de', 'Fotografiere die goldenen Schindeln aus einer Seitengasse.', 'Goldenes Dachl', 'Fotografier das Goldene Dachl aus einer Seitengasse.'),
  ('37-at-2775220-spot', 'en', 'Frame the golden shingles from a side street.', 'Goldenes Dachl', 'Photograph the Goldenes Dachl from a side street.'),
  ('37-ch-2657896-spot', 'de', 'Bring die Zwillingstürme von der Limmat aus ins Bild.', 'Grossmünster', 'Fotografier die zwei Türme von der Limmat aus.'),
  ('37-ch-2657896-spot', 'en', 'Frame the twin towers from the riverbank.', 'Grossmünster', 'Photograph the two towers from the river.'),
  ('37-ch-2659994-spot', 'de', 'Suche eine steinerne Figur außen an der Kathedrale.', 'Cathédrale de Lausanne', 'Such außen an der Kathedrale eine Figur aus Stein.'),
  ('37-ch-2659994-spot', 'en', 'Find a stone figure outside the cathedral.', 'Cathédrale de Lausanne', 'Find a stone figure on the outside of the cathedral.'),
  ('37-de-2805615-spot', 'de', 'Fotografiere eine Brückenfigur vor dem Hang gegenüber.', 'Alte Mainbrücke', 'Fotografier eine der Figuren auf der Brücke.'),
  ('37-de-2805615-spot', 'en', 'Frame a statue against the opposite hillside.', 'Alte Mainbrücke', 'Photograph one of the statues on the bridge.'),
  ('37-de-2805753-spot', 'de', 'Lass den Turm aus den Baumkronen ragen.', 'Toelleturm', 'Fotografier den Turm so, dass man auch die Bäume sieht.'),
  ('37-de-2805753-spot', 'en', 'Frame the tower rising above the trees.', 'Toelleturm', 'Photograph the tower with the trees in the picture.'),
  ('37-de-2820860-spot', 'de', 'Fotografiere die Gasse mit dem Kirchturm im Hintergrund.', 'Stiftskirche', 'Fotografier den Kirchturm aus einer Gasse.'),
  ('37-de-2820860-spot', 'en', 'Frame a lane with the church tower behind it.', 'Stiftskirche', 'Photograph the church tower from a lane.'),
  ('37-de-2825297-spot', 'de', 'Lass die Jubiläumssäule eine Wolke oder eine Dachkante berühren.', 'Schlossplatz', 'Fotografier die Säule am Schlossplatz von ganz unten.'),
  ('37-de-2825297-spot', 'en', 'Line up the column with a cloud or a roof.', 'Schlossplatz', 'Photograph the column on the square from right below.'),
  ('37-de-2861650-spot', 'de', 'Zeig ein goldenes Detail des Schönen Brunnens.', 'Hauptmarkt', 'Such am Schönen Brunnen etwas Goldenes und geh nah ran.'),
  ('37-de-2861650-spot', 'en', 'Show one golden detail of the Schöner Brunnen.', 'Hauptmarkt', 'Find something golden on the Schöner Brunnen and get close.'),
  ('37-de-2867543-spot', 'de', 'Finde die beiden Türme aus einer ungewöhnlichen Perspektive.', 'St.-Paulus-Dom', 'Fotografier die beiden Türme von einer Stelle, wo sonst keiner steht.'),
  ('37-de-2867543-spot', 'en', 'Find an unusual angle on the two towers.', 'St.-Paulus-Dom', 'Photograph both towers from a spot where nobody else stands.'),
  ('37-de-2867714-spot', 'de', 'Such eine Figur hoch am Rathaus und zoome sie heran.', 'Marienplatz', 'Such oben am Rathaus eine Figur und zoom ran.'),
  ('37-de-2867714-spot', 'en', 'Zoom in on a figure high on the town hall.', 'Marienplatz', 'Find a figure high up on the town hall and zoom in.'),
  ('37-de-2873891-spot', 'de', 'Zeig eine Figur der Grupello-Pyramide aus der Nähe.', 'Paradeplatz', 'Geh nah an die Grupello-Pyramide und fotografier eine der Figuren.'),
  ('37-de-2873891-spot', 'en', 'Take a close look at one figure of the Grupello pyramid.', 'Paradeplatz', 'Get close to the Grupello pyramid and photograph one of the figures.'),
  ('37-de-2874225-spot', 'de', 'Finde ein Muster im roten Sandstein.', 'Mainzer Dom', 'Geh nah an die Mauer vom Dom und fotografier den roten Stein.'),
  ('37-de-2874225-spot', 'en', 'Spot a pattern in the red sandstone.', 'Mainzer Dom', 'Get close to the cathedral wall and photograph the red stone.'),
  ('37-de-2879139-spot', 'de', 'Rahme die Kirche mit einem Baum oder einem Torbogen ein.', 'Thomaskirche', 'Fotografier die Thomaskirche so, dass auch ein Baum drauf ist.'),
  ('37-de-2879139-spot', 'en', 'Frame the church with a tree or an arch.', 'Thomaskirche', 'Photograph the Thomaskirche with a tree in the picture.'),
  ('37-de-2886242-spot', 'de', 'Zeig nur die untersten Meter der gotischen Fassade.', 'Kölner Dom', 'Stell dich direkt vor den Dom und fotografier nur das unterste Stück.'),
  ('37-de-2886242-spot', 'en', 'Show just the lowest few metres of Gothic stonework.', 'Kölner Dom', 'Stand right in front of the cathedral and photograph only the bottom part.'),
  ('37-de-2891122-spot', 'de', 'Rahme ein Stück Himmel zwischen zwei Baumkronen ein.', 'Forstbaumschule', 'Stell dich unter die Bäume und fotografier nach oben.'),
  ('37-de-2891122-spot', 'en', 'Frame the sky between two treetops.', 'Forstbaumschule', 'Stand under the trees and take a photo straight up.'),
  ('37-de-2892794-spot', 'de', 'Zeig eine der Achsen, die auf das Schloss zulaufen.', 'Karlsruher Schloss', 'Fotografier das Schloss von einer der Straßen, die gerade darauf zulaufen.'),
  ('37-de-2892794-spot', 'en', 'Show an avenue leading towards the palace.', 'Karlsruher Schloss', 'Photograph the palace from one of the streets that lead straight to it.'),
  ('37-de-2907911-spot', 'de', 'Such vom Neckarufer aus die schönste Linie der Brücke.', 'Theodor-Heuss-Brücke', 'Fotografier die Brücke vom Neckarufer aus.'),
  ('37-de-2907911-spot', 'en', 'Find the best line of the bridge from the riverbank.', 'Theodor-Heuss-Brücke', 'Photograph the bridge from the riverbank.'),
  ('37-de-2910831-spot', 'de', 'Fotografiere eine Spiegelung vom Uferweg aus.', 'Maschpark', 'Such im Maschpark etwas, das sich im Wasser spiegelt.'),
  ('37-de-2910831-spot', 'en', 'Photograph a reflection from the lakeside path.', 'Maschpark', 'Find something reflected in the water at the Maschpark.'),
  ('37-de-2911298-spot', 'de', 'Rahme die Binnenalster zwischen zwei Laternen ein.', 'Lombardsbrücke', 'Fotografier von der Brücke aus die Binnenalster.'),
  ('37-de-2911298-spot', 'en', 'Frame the Binnenalster between two lamps.', 'Lombardsbrücke', 'Photograph the Binnenalster from the bridge.'),
  ('37-de-2918632-spot', 'de', 'Zeig ein Detail des Gänseliesels vom Platz aus.', 'Altes Rathaus', 'Geh zum Gänseliesel und fotografier es aus der Nähe.'),
  ('37-de-2918632-spot', 'en', 'Capture one detail of the Gänseliesel from the square.', 'Altes Rathaus', 'Go to the Gänseliesel and photograph it up close.'),
  ('37-de-2920512-spot', 'de', 'Fotografiere vom Weg aus den Übergang zwischen Mauer und Dach.', 'Altes Schloss', 'Fotografier das Dach vom Alten Schloss.'),
  ('37-de-2920512-spot', 'en', 'Capture the line where wall meets roof from the path.', 'Altes Schloss', 'Photograph the roof of the Altes Schloss.'),
  ('37-de-2925177-spot', 'de', 'Zeig, wie die Stufen den Platz teilen.', 'Augustinerplatz', 'Setz dich auf die Stufen am Augustinerplatz und fotografier den Platz.'),
  ('37-de-2925177-spot', 'en', 'Show how the steps divide the square.', 'Augustinerplatz', 'Sit on the steps at Augustinerplatz and photograph the square.'),
  ('37-de-2925533-spot', 'de', 'Bring den Turm und ein Hochhaus in dasselbe Bild.', 'Eschenheimer Turm', 'Fotografier den Eschenheimer Turm zusammen mit einem Hochhaus.'),
  ('37-de-2925533-spot', 'en', 'Fit the tower and a skyscraper into one shot.', 'Eschenheimer Turm', 'Photograph the Eschenheimer Turm together with a skyscraper.'),
  ('37-de-2928810-spot', 'de', 'Finde eine geschwungene Linie an der Außenwand.', 'Aalto-Theater', 'Such an der Außenwand vom Aalto-Theater eine Kurve.'),
  ('37-de-2928810-spot', 'en', 'Find a sweeping curve on the outside wall.', 'Aalto-Theater', 'Find a curve on the outside wall of the Aalto-Theater.'),
  ('37-de-2929567-spot', 'de', 'Finde eine Stelle, an der sich zwei Wege kreuzen.', 'Schlossgarten', 'Such im Schlossgarten eine Stelle, wo sich zwei Wege kreuzen.'),
  ('37-de-2929567-spot', 'en', 'Find a spot where two garden paths meet.', 'Schlossgarten', 'Find a spot in the Schlossgarten where two paths cross.'),
  ('37-de-2934246-spot', 'de', 'Folge einer der weißen Kurven bis zum Bildrand.', 'Düsseldorfer Schauspielhaus', 'Fotografier eine der weißen Kurven am Schauspielhaus.'),
  ('37-de-2934246-spot', 'en', 'Follow one white curve to the edge of the frame.', 'Düsseldorfer Schauspielhaus', 'Photograph one of the white curves of the Schauspielhaus.'),
  ('37-de-2935022-spot', 'de', 'Halte helle und dunkle Sandsteinblöcke in einem Ausschnitt fest.', 'Frauenkirche', 'Such an der Frauenkirche eine Stelle, wo helle und dunkle Steine nebeneinander sind.'),
  ('37-de-2935022-spot', 'en', 'Fit light and dark sandstone into one frame.', 'Frauenkirche', 'Find a spot on the Frauenkirche where light and dark stones sit side by side.'),
  ('37-de-2935517-spot', 'de', 'Finde ein Detail am Turm, das du von der Einkaufsstraße aus siehst.', 'Reinoldikirche', 'Schau von der Einkaufsstraße zum Turm rauf und fotografier ihn.'),
  ('37-de-2935517-spot', 'en', 'Find a tower detail visible from the shopping street.', 'Reinoldikirche', 'Look up at the tower from the shopping street and photograph it.'),
  ('37-de-2938913-spot', 'de', 'Finde eine Figur oder ein Ornament am Eingang.', 'Hessisches Landesmuseum', 'Such am Eingang vom Landesmuseum eine Figur.'),
  ('37-de-2938913-spot', 'en', 'Find a figure or ornament by the entrance.', 'Hessisches Landesmuseum', 'Find a figure by the entrance of the Landesmuseum.'),
  ('37-de-2944388-spot', 'de', 'Finde einen Kontrast zwischen der Fassade und den Wallanlagen.', 'Kunsthalle Bremen', 'Fotografier die Kunsthalle von den Wallanlagen aus.'),
  ('37-de-2944388-spot', 'en', 'Capture a contrast between the facade and the park.', 'Kunsthalle Bremen', 'Photograph the Kunsthalle from the park.'),
  ('37-de-2946447-spot', 'de', 'Finde einen Blick vom Hofgarten auf die gelbe Fassade.', 'Kurfürstliches Schloss', 'Fotografier das gelbe Schloss vom Hofgarten aus.'),
  ('37-de-2946447-spot', 'en', 'Find a view of the yellow facade from the Hofgarten.', 'Kurfürstliches Schloss', 'Photograph the yellow palace from the Hofgarten.'),
  ('37-de-2947416-spot', 'de', 'Such draußen am Campus die längste Reihe gleicher Fenster.', 'Ruhr-Universität Bochum', 'Such draußen am Campus die längste Reihe gleicher Fenster.'),
  ('37-de-2947416-spot', 'en', 'Find the longest row of matching windows from outside.', 'Ruhr-Universität Bochum', 'Find the longest row of matching windows on campus.'),
  ('37-de-2949186-spot', 'de', 'Zeig einen Ort, an dem du dich mit Freunden treffen würdest.', 'Siegfriedplatz', 'Fotografier am Siegfriedplatz die Stelle, wo du dich mit Freunden treffen würdest.'),
  ('37-de-2949186-spot', 'en', 'Show where you would meet friends on the square.', 'Siegfriedplatz', 'Photograph where on Siegfriedplatz you would meet your friends.'),
  ('37-de-2950159-spot', 'de', 'Spiegle den Fernsehturm in einer Scheibe.', 'Alexanderplatz', 'Such eine Scheibe, in der sich der Fernsehturm spiegelt.'),
  ('37-de-2950159-spot', 'en', 'Catch the TV tower reflected in a window.', 'Alexanderplatz', 'Find a window with the TV tower reflected in it.'),
  ('37-de-3247449-spot', 'de', 'Such an der Außenwand zwei verschiedene Steinfarben.', 'Aachener Dom', 'Such an der Außenwand vom Dom zwei Steine in verschiedenen Farben.'),
  ('37-de-3247449-spot', 'en', 'Look for two colours of stone on the outer wall.', 'Aachener Dom', 'Find two stones in different colours on the outer wall of the cathedral.')
) as v(slug, language, old_description, title, description)
join public.quests q on q.slug = v.slug
where t.quest_id = q.id and t.language = v.language and t.description = v.old_description;

-- Campus and weekend quests.
update public.quest_translations t set title = v.title, description = v.description
from (values
  ('outing-graz-1', 'de', 'Such am Campus einen ruhigen Platz für die nächste Pause. Zeig den Blick von dort.', 'Pause am Campus', 'Such dir am Campus einen Platz für die nächste Pause und fotografier, was du von dort siehst.'),
  ('outing-graz-1', 'en', 'Find a quiet spot on campus for your next break. Show the view from there.', 'Break on campus', 'Find a place on campus for your next break and photograph what you see from there.'),
  ('outing-graz-2', 'de', 'Such dir einen Vortrag beim Finance Club Graz aus. Überleg dir eine Frage und fotografiere sie auf einem Zettel am Campus.', 'Frage an den Finance Club', 'Such dir einen Vortrag vom Finance Club Graz aus. Schreib eine Frage dazu auf einen Zettel und fotografier ihn am Campus.'),
  ('outing-graz-2', 'en', 'Pick a talk at Finance Club Graz. Think of one question and photograph your handwritten note on campus.', 'A question for the Finance Club', 'Pick a talk by Finance Club Graz. Write a question about it on a piece of paper and photograph it on campus.'),
  ('outing-graz-3', 'de', 'Finde auf dem Weg zwischen zwei Unigebäuden ein Detail, das du bisher immer übersehen hast.', 'Von Gebäude zu Gebäude', 'Geh von einem Unigebäude zum nächsten und fotografier etwas, das dir vorher nie aufgefallen ist.'),
  ('outing-graz-3', 'en', 'On your way between two campus buildings, find a detail you usually walk past.', 'From building to building', 'Walk from one uni building to the next and photograph something you never noticed before.'),
  ('outing-graz-ice-26', 'de', 'Finde ein Detail im Eis oder im Innenhof. Der Hof öffnet von 8 bis 21 Uhr. Wie lange das Eis hält, hängt vom Wetter ab.', 'Eiskrippe', 'Geh in den Hof und fotografier das Eis. Offen ist von 8 bis 21 Uhr. Wenn es zu warm ist, kann es schon geschmolzen sein.'),
  ('outing-graz-ice-26', 'en', 'Find a detail in the ice or courtyard. Open 08:00–21:00. The ice depends on the weather.', 'Ice in the courtyard', 'Go into the courtyard and photograph the ice. Open from 8:00 to 21:00. If it has been warm, it may have melted.'),
  ('outing-vienna-advent-26', 'de', 'Finde am Rathausplatz ein besonderes Lichtmotiv. Der Markt öffnet um 10 Uhr und schließt um 22 Uhr, am 24.12. um 18:30 Uhr.', 'Christkindlmarkt am Rathausplatz', 'Fotografier am Rathausplatz die Lichter, die dir am besten gefallen. Offen ist von 10 bis 22 Uhr, am 24.12. nur bis 18:30 Uhr.'),
  ('outing-vienna-advent-26', 'en', 'Frame an unusual light at Rathausplatz. Market hours are 10:00 to 22:00, closing at 18:30 on 24 December.', 'Christmas market at Rathausplatz', 'Photograph the lights you like best at Rathausplatz. Open from 10:00 to 22:00, on 24 December only until 18:30.'),
  ('outing-vienna-ice-27', 'de', 'Finde zwischen 10 und 22 Uhr vom öffentlichen Platz aus einen Blick auf die Eisbahn. Du brauchst kein Ticket.', 'Eislaufen am Rathausplatz', 'Fotografier die Eisbahn vom Platz aus, zwischen 10 und 22 Uhr. Dafür brauchst du kein Ticket.'),
  ('outing-vienna-ice-27', 'en', 'Find a view of the rink from the public square between 10:00 and 22:00. No ticket needed.', 'Ice rink at Rathausplatz', 'Photograph the ice rink from the square, between 10:00 and 22:00. You do not need a ticket.'),
  ('outing-weekend-turns', 'de', 'Biegt abwechselnd in drei unbekannte Straßen ein. Allein unterwegs? Nimm dreimal die zweite Abzweigung. Fotografiere euren Fund.', 'Dreimal abbiegen', 'Biegt dreimal in eine Straße ab, die ihr nicht kennt, und wechselt euch beim Aussuchen ab. Wo ihr landet, macht ihr das Foto.'),
  ('outing-weekend-turns', 'en', 'Take turns choosing three unfamiliar streets. On your own? Take the second turn three times. Photograph a discovery.', 'Three turns', 'Turn into a street you do not know three times and take turns choosing. Take the photo where you end up.'),
  ('outing-weekend-water', 'de', 'Folge einem Bach, Kanal oder Fluss bis zur nächsten Brücke. Fotografiere eine Spiegelung vom sicheren Ufer aus.', 'Am Wasser entlang', 'Geh an einem Bach oder Fluss entlang bis zur nächsten Brücke und fotografier das Wasser vom Ufer aus.'),
  ('outing-weekend-water', 'en', 'Follow a stream, canal or river to the next bridge. Photograph a reflection from the bank.', 'Along the water', 'Walk along a stream or river to the next bridge and photograph the water from the bank.'),
  ('outing-wu-1', 'de', 'Geh am Learning Center entlang. Finde einen Winkel, aus dem das Gebäude fast zu kippen scheint.', 'Learning Center', 'Geh einmal ums Learning Center und fotografier es dort, wo es am schiefsten aussieht.'),
  ('outing-wu-1', 'en', 'Walk around the Learning Center. Find an angle that makes the building look like it is leaning.', 'Learning Center', 'Walk around the Learning Center and photograph it where it looks most tilted.'),
  ('outing-wu-2', 'de', 'Finde am Campus einen Aushang für einen Clubabend. Welches Thema interessiert dich? Fotografiere ein Detail ohne Kontaktdaten.', 'Was macht ein Finance Club?', 'Such am Campus einen Aushang für einen Clubabend. Namen und Nummern bitte nicht mitfotografieren.'),
  ('outing-wu-2', 'en', 'Find a campus poster for a club night. Which topic interests you? Capture a detail without contact information.', 'What does a finance club do?', 'Find a poster for a club night on campus. Please leave names and numbers out of the photo.'),
  ('outing-wu-3', 'de', 'Such dir einen Club aus und überlege, was du beim ersten Treffen fragen würdest. Fotografiere deine Frage auf Papier.', 'Frage an einen Club', 'Such dir einen Club aus und schreib auf, was du beim ersten Treffen fragen würdest. Fotografier den Zettel.'),
  ('outing-wu-3', 'en', 'Pick a club and write down a question for your first meeting. Photograph your note.', 'A question for a club', 'Pick a club and write down what you would ask at the first meeting. Photograph the note.')
) as v(slug, language, old_description, title, description)
join public.quests q on q.slug = v.slug
where t.quest_id = q.id and t.language = v.language and t.description = v.old_description;

-- The same quests that exist once per city.
update public.quest_translations t set title = v.title, description = v.description
from (values
  ('-letters', 'de', 'Drei Buchstaben', 'Such den Namen deiner Stadt auf einem Schild und fotografier nur die ersten drei Buchstaben.'),
  ('-letters', 'en', 'Three letters', 'Find the name of your city on a sign and photograph only the first three letters.'),
  ('-campus', 'de', null, 'Such draußen am Campus einen Platz, wo man in Ruhe Pause machen kann.'),
  ('-campus', 'en', null, 'Find a spot outside on campus where you can take a quiet break.'),
  ('-club', 'de', 'Aushang am Campus', 'Such am Campus den Aushang einer Studentengruppe. Namen und Nummern bitte nicht mitfotografieren.'),
  ('-club', 'en', 'Campus notice board', 'Find a poster from a student group on campus. Please leave names and numbers out of the photo.')
) as s(ending, language, title_new, description)
cross join lateral (select q.id, coalesce(s.title_new, x.title) as title, s.description, s.language
  from public.quests q join public.quest_translations x on x.quest_id = q.id and x.language = s.language
  where q.slug like '37-%' and q.slug like '%' || s.ending
    and x.description in (
      'Finde den Namen deiner Stadt auf einem öffentlichen Schild. Zeig nur die ersten drei Buchstaben.',
      'Find the name of your city on a public sign. Show just the first three letters.',
      'Finde draußen beim Campus einen ruhigen Platz für die nächste Lernpause.',
      'Find a quiet spot outside the campus for your next study break.',
      'Finde einen Aushang für eine studentische Initiative. Zeig das Motiv ohne Namen oder Kontaktdaten.',
      'Find a student society poster. Show the design without names or contact details.')) as v
where t.quest_id = v.id and t.language = v.language;

update public.quest_translations t
set title = case t.language when 'de' then 'Neuer Treffpunkt' else 'New meeting point' end,
    description = case t.language
      when 'de' then regexp_replace(t.description, '^Verabrede dich in (.+) an einem neuen Ort\. Fotografiere euer Erkennungszeichen\.$',
        'Triff dich in \1 mit jemandem an einem Ort, wo ihr noch nie wart.')
      else regexp_replace(t.description, '^Choose a new meeting point in (.+)\. Photograph the landmark you agreed on\.$',
        'Meet someone in \1 at a place where neither of you has been.') end
from public.quests q
where q.id = t.quest_id and q.slug like '37-%-people'
  and (t.description like 'Verabrede dich in %' or t.description like 'Choose a new meeting point in %');

update public.quest_translations t
set description = case t.language
      when 'de' then regexp_replace(t.description, '^Such bei „(.+)“ ein winziges Detail und lass den Rest des Ortes aus dem Bild\.$',
        'Geh bei „\1“ ganz nah ran und fotografier etwas Kleines.')
      else regexp_replace(t.description, '^At (.+), capture a tiny detail without showing the whole place\.$',
        'Get really close at \1 and photograph something small.') end
from public.quests q
where q.id = t.quest_id and q.slug like '37-%-detail'
  and (t.description like 'Such bei „%' or t.description like 'At %, capture a tiny detail%');

-- Quests made from imported city events.
update public.quest_translations set description = 'Geh hin und mach vor dem Eingang ein Foto.'
where description = 'Finde vor dem Veranstaltungsort ein besonderes Detail. Bleib im öffentlichen Bereich.';
update public.quest_translations set description = 'Go there and take a photo outside the entrance.'
where description = 'Find an unusual detail outside the venue. Stay in the public area.';

create or replace function public.stage_city_events(p_items jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  qid uuid;
  total integer := 0;
  event_key text;
  begin_at timestamptz;
  finish_at timestamptz;
begin
  for item in select value from jsonb_array_elements(p_items) loop
    event_key := item->>'external_id';
    if event_key is null or event_key !~ '^ticketmaster:[A-Za-z0-9_-]+$' then raise exception 'INVALID_VALUE'; end if;
    perform pg_advisory_xact_lock(hashtextextended(event_key,0));
    select quest_id into qid from private.outings where external_id=event_key;
    if item->>'status'='cancelled' then
      update private.outings set published=false where quest_id=qid;
      continue;
    end if;
    begin_at := (item->>'starts_at')::timestamptz;
    finish_at := (item->>'ends_at')::timestamptz;
    if begin_at is null or finish_at is null or finish_at<=begin_at or not exists(select from public.cities where id=item->>'city_id' and active)
      or coalesce(item->>'source_url','') !~ '^https://' then raise exception 'INVALID_VALUE'; end if;
    if qid is null then
      insert into public.quests(slug,tier,xp,city_id,duration_minutes,active)
      values('event-'||md5(event_key),'explore',25,item->>'city_id',20,false) returning id into qid;
      insert into public.quest_translations(quest_id,language,title,description) values
        (qid,'de',left(item->>'title',80),'Geh hin und mach vor dem Eingang ein Foto.'),
        (qid,'en',left(item->>'title',80),'Go there and take a photo outside the entrance.');
      insert into private.outings(quest_id,kind,place,source_url,starts_at,ends_at,published,external_id)
      values(qid,'city_events',item->>'place',item->>'source_url',begin_at,finish_at,false,event_key);
    else
      update private.outings set starts_at=begin_at,ends_at=finish_at,place=item->>'place',
        source_url=item->>'source_url',published=false
      where quest_id=qid and (starts_at, ends_at, place, source_url)
        is distinct from (begin_at, finish_at, item->>'place', item->>'source_url');
    end if;
    total := total+1;
  end loop;
  return total;
end $$;
