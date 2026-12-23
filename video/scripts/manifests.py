"""Writes public/assets/viral-manifest.json and explainer-manifest.json. python3 scripts/manifests.py"""
import json, os
P = 'https://www.pexels.com'
LIC = {'license': 'Pexels License (free for commercial use, no credit needed)', 'license_url': P + '/license/'}
A = {
    'scroll-hoodie': ('video/scroll-hoodie.mp4', 'video', 'Man using a smartphone in the dark', 'VAZHNIK', '/video/man-using-a-smartphone-in-the-dark-7942761/', 'person using smartphone in the dark', 'Cropped below the chin, so nobody can be recognised. 25 to 30 frames per second.'),
    'scroll-bed': ('video/scroll-bed.mp4', 'video', 'People Browsing on their Phone', 'SHVETS production', '/video/people-browsing-on-their-phone-7987510/', 'scrolling phone in bed at night', 'Cropped to the hand and the phone.'),
    'friends-town': ('video/friends-town.mp4', 'video', 'Back View of a Couple Walking', 'Kampus Production', '/video/back-view-of-a-couple-walking-6180867/', 'friends walking in the city from behind', 'From behind only.'),
    'friends-tree': ('video/friends-tree.mp4', 'video', 'People Doing Picnic', 'Ron Lach', '/video/people-doing-picnic-9577809/', 'friends picnic in the park', 'Far away and out of focus.'),
    'friends-sunset': ('photo/friends-sunset.jpg', 'photo', 'Silhouette of Friends Walking in a Park at Sunset', 'Vitaly Gariev', '/photo/silhouette-of-friends-walking-in-a-park-at-sunset-36763443/', 'friends silhouette sunset', 'Silhouettes from behind.'),
    'suitcase': ('photo/suitcase.jpg', 'photo', 'Back View of a Woman Walking with a Red Suitcase on a Street', 'Laurentiu Eduard', '/photo/back-view-of-a-woman-walking-with-a-red-suitcase-on-a-street-15930219/', 'moving to a new city with a suitcase', 'From behind. Not taken in Vienna as far as known.'),
    'alte-donau': ('photo/alte-donau.jpg', 'photo', 'Scenic View Of City During Dawn', 'Pierre Blaché', '/photo/scenic-view-of-city-during-dawn-2351399/', 'Vienna Alte Donau', 'Also the picture in the camera and review pages.'),
}
IN = {
    'selfie': ('Silhouette Photo of Person During Golden Hour', 'mododeolhar', '/photo/silhouette-photo-of-person-during-golden-hour-2475138/'),
    'stephan': ("St. Stephen's Cathedral Spires in Vienna at Golden Hour", 'Vladimir Srajber', '/photo/st-stephen-s-cathedral-spires-in-vienna-at-golden-hour-29689578/'),
    's2': ('Silhouette of Woman', 'Max Andrey', '/photo/silhouette-of-woman-1027131/'),
    'tram': ('Vienna tram', 'Rasita Li', '/photo/20743714/'),
    's3': ('Silhouette of unrecognizable man showing V sign on seashore at sunset', 'Denise Rodrigues dos Leal', '/photo/silhouette-of-unrecognizable-man-showing-v-sign-on-seashore-at-sunset-5432810/'),
    'kanal': ('Donaukanal in Vienna', 'Pierre Matile', '/photo/30005858/'),
    's4': ('Person Looking at City Lights', 'Sai Krishna Sudevan', '/photo/person-looking-at-city-lights-11877937/'),
    'peter': ("A Picturesque View of the St. Peter's Church in Vienna", 'irenefilms', '/photo/a-picturesque-view-of-the-st-peter-s-church-in-vienna-7431083/'),
}
SCREENS = {
    'lock': ('drawn in src/remotion/ui.tsx (LockPage)', 'src/lib/lock/phone.ts', 'iOS draws this page, so it cannot be captured in a browser. Colours and texts are the ones the app sends to iOS.'),
    'today': ('screens/today.png', 'src/app/(tabs)/index.tsx'), 'cam_back': ('screens/cam_back.png', 'src/components/ProofCamera.tsx'),
    'cam_front': ('screens/cam_front.png', 'src/components/ProofCamera.tsx'), 'review': ('screens/review.png', 'src/app/quest/[id].tsx'),
    'success4': ('screens/success4.png', 'src/app/quest/success.tsx'), 'wheel': ('screens/wheel-scroll/', 'src/app/setup.tsx, src/components/TimeWheel.tsx'),
    'week': ('screens/week.png', 'src/components/WeekSheet.tsx'), 'feed': ('screens/feed.png, screens/feed-scroll/, screens/feed_group.png', 'src/app/(tabs)/friends.tsx'),
    'map': ('screens/map3.png, screens/map4.png', 'src/app/(tabs)/map.tsx', 'The app shows Apple Maps here. For the capture the same page got a map drawn from OpenStreetMap data.'),
    'events': ('screens/events.png', 'src/app/(tabs)/events.tsx'),
}
MAP = {'file': 'map/kaisermuehlen.png', 'type': 'map data', 'source': 'OpenStreetMap contributors, Overture Maps Foundation', 'source_url': 'https://www.openstreetmap.org/copyright', 'license': 'ODbL 1.0', 'credit_needed': 'Yes. "© OpenStreetMap, Overture Maps" is in the picture and has to stay there.'}


def write(name, comp, clips, inside, screens, sfx):
    out = {'composition': comp, 'music': None, 'music_note': 'No music inside. Add a song in Instagram or TikTok when posting.',
           'broll': [dict(zip(('file', 'type', 'title', 'photographer', 'source_url', 'query', 'note'), A[k]), source='Pexels', **LIC) for k in clips],
           'photos_inside_app_screens': [dict(title=IN[k][0], photographer=IN[k][1], source_url=P + IN[k][2], source='Pexels', **LIC) for k in inside],
           'app_screens': [dict(zip(('file', 'app_code', 'note'), SCREENS[k])) for k in screens],
           'map': MAP, 'sound': {'file': sfx, 'source': 'made in scripts/sfx.py, no samples', 'license': 'own work'},
           'fonts': [{'name': 'Inter and Inter Display', 'license': 'SIL Open Font License 1.1', 'source_url': 'https://github.com/rsms/inter'}],
           'demo_content': 'Names, groups and numbers inside the app screens (Lena, Omar, Paul, Mia, WG Neubau, Neu in Wien) are examples, not real users.'}
    for b in out['broll']: b['source_url'] = P + b['source_url']
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/assets', name), 'w') as f:
        json.dump(out, f, ensure_ascii=False, indent=2); f.write('\n')


write('viral-manifest.json', 'OblikoViral', ['scroll-hoodie', 'scroll-bed', 'friends-town', 'friends-sunset'], ['selfie'], ['lock', 'today', 'cam_back', 'cam_front', 'success4'], 'sfx/viral.wav')
write('explainer-manifest.json', 'OblikoExplainer', ['suitcase', 'scroll-bed', 'scroll-hoodie', 'alte-donau', 'friends-tree'], list(IN), list(SCREENS), 'sfx/explainer.wav')
