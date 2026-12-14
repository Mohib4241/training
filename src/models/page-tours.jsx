// Model: the spoken tours of the pages that are not a machine: Home, the Hard Services list and the maintenance checklist list.
// Same pattern as the machine guide: en and hi are [title, caption] pairs (hi in Roman letters, shown on screen), speech is the
// same line for a Hindi browser voice, and audioHi is the line written fully in Devanagari for the recorded voice.
// target names an element the page offers (see views/pages): the ring goes around it while the step is spoken.
const frame=(id,target,gesture,en,hi,speech,audioHi)=>({id,target,gesture,en,hi,speech,audioHi});

// the last step is the same everywhere, so it is recorded once
const toolsStep=frame('page-tools','toolbar','point',
 ['Your guide controls','Press Guide to hear a tour again. Turn sound on or off, pick English or Hinglish, and switch Auto guide off if you like.'],
 ['Aapke guide controls','Tour phir se sunne ke liye Guide dabao. Sound on ya off karo, English ya Hinglish chuno, aur chaho to Auto guide band kar do.'],
 'Tour फिर से सुनने के लिए Guide दबाओ। Sound on या off करो, English या Hinglish चुनो, और चाहो तो Auto guide बंद कर दो।',
 'टूर फिर से सुनने के लिए गाइड दबाओ। साउंड ऑन या ऑफ़ करो, इंग्लिश या हिंग्लिश चुनो, और चाहो तो ऑटो गाइड बंद कर दो।');

export const PAGE_TOURS={
 home:[
  frame('home-welcome','hero','point',
   ['Welcome to Training Academy','Learn the machine, then practise the task. This short tour shows you around, and you can stop it at any time.'],
   ['Training Academy mein swagat hai','Pehle machine seekho, phir task practise karo. Yeh chhota tour aapko sab dikhayega, aur aap ise kabhi bhi rok sakte ho.'],
   'Training Academy में स्वागत है। पहले machine सीखो, फिर task practise करो। यह छोटा tour आपको सब दिखाएगा, और आप इसे कभी भी रोक सकते हो।',
   'ट्रेनिंग एकेडमी में स्वागत है। पहले मशीन सीखो, फिर टास्क प्रैक्टिस करो। यह छोटा टूर आपको सब दिखाएगा, और आप इसे कभी भी रोक सकते हो।'),
  frame('home-open','open','tap',
   ['Open a machine','Tap Open a machine. The machine opens in 3D and you can see what every part does.'],
   ['Machine kholo','Open a machine dabao. Machine 3D mein khulegi aur aap dekh sakte ho ki har part kya karta hai.'],
   'Open a machine दबाओ। Machine 3D में खुलेगी और आप देख सकते हो कि हर part क्या करता है।',
   'ओपन अ मशीन दबाओ। मशीन थ्री-डी में खुलेगी और आप देख सकते हो कि हर पार्ट क्या करता है।'),
  frame('home-practise','practise','tap',
   ['Practise a task','Tap Practise a task to do the maintenance steps yourself, in order, and check your work against the checklist.'],
   ['Task practise karo','Practise a task dabao. Maintenance ke steps khud karo, order mein, aur checklist se apna kaam check karo.'],
   'Practise a task दबाओ। Maintenance के steps खुद करो, order में, और checklist से अपना काम check करो।',
   'प्रैक्टिस अ टास्क दबाओ। मेंटेनेंस के स्टेप्स खुद करो, ऑर्डर में, और चेकलिस्ट से अपना काम चेक करो।'),
  frame('home-facts','facts','point',
   ['What is here','These figures show how much there is to learn: the machines in 3D, the sections, and the practice tasks.'],
   ['Yahan kya hai','Yeh numbers dikhate hain ki kitna seekhne ko hai: 3D machines, sections aur practice tasks.'],
   'ये numbers दिखाते हैं कि कितना सीखने को है: 3D machines, sections और practice tasks।',
   'ये नंबर्स दिखाते हैं कि कितना सीखने को है: थ्री-डी मशीन्स, सेक्शन्स और प्रैक्टिस टास्क्स।'),
  frame('home-flow','flow','point',
   ['The learning flow','Every machine has the same four steps: Explore, Operate, Practise and Check. So you always know what comes next.'],
   ['Seekhne ka flow','Har machine ke wahi chaar steps hain: Explore, Operate, Practise aur Check. Isliye aapko hamesha pata rehta hai ki aage kya hai.'],
   'हर machine के वही चार steps हैं: Explore, Operate, Practise और Check। इसलिए आपको हमेशा पता रहता है कि आगे क्या है।',
   'हर मशीन के वही चार स्टेप्स हैं: एक्सप्लोर, ऑपरेट, प्रैक्टिस और चेक। इसलिए आपको हमेशा पता रहता है कि आगे क्या है।'),
  frame('home-goals','goals','point',
   ['Three things to try','Learn the machine, practise the task, or watch a floor being cleaned. Each card has its own button.'],
   ['Teen cheezein try karo','Machine seekho, task practise karo, ya floor saaf hota hua dekho. Har card ka apna button hai.'],
   'तीन चीज़ें try करो: Machine सीखो, task practise करो, या floor साफ़ होता हुआ देखो। हर card का अपना button है।',
   'तीन चीज़ें ट्राई करो: मशीन सीखो, टास्क प्रैक्टिस करो, या फ़्लोर साफ़ होता हुआ देखो। हर कार्ड का अपना बटन है।'),
  frame('home-sections','sections','point',
   ['Soft and Hard Services','These are your two sections. Soft Services is cleaning equipment; Hard Services is electrical and MEP. Tap Start beside any machine.'],
   ['Soft aur Hard Services','Yeh aapke do sections hain. Soft Services mein cleaning equipment hai, Hard Services mein electrical aur MEP. Kisi bhi machine ke saamne Start dabao.'],
   'ये आपके दो sections हैं। Soft Services में cleaning equipment है, Hard Services में electrical और MEP। किसी भी machine के सामने Start दबाओ।',
   'ये आपके दो सेक्शन्स हैं। सॉफ़्ट सर्विसेज़ में क्लीनिंग इक्विपमेंट है, हार्ड सर्विसेज़ में इलेक्ट्रिकल और एमईपी। किसी भी मशीन के सामने स्टार्ट दबाओ।'),
  frame('home-menu','menu','point',
   ['The menu','The menu on the left lists the same machines. Open it any time to jump straight to one.'],
   ['Menu','Left side ke menu mein wahi machines hain. Kisi bhi waqt ise kholo aur seedha ek machine par jao.'],
   'Left side के menu में वही machines हैं। किसी भी वक़्त इसे खोलो और सीधा एक machine पर जाओ।',
   'लेफ़्ट साइड के मेन्यू में वही मशीन्स हैं। किसी भी वक़्त इसे खोलो और सीधा एक मशीन पर जाओ।'),
  toolsStep
 ],
 catalogue:[
  frame('catalogue-title','title','point',
   ['Hard Services equipment','This page lists every Hard Services machine, from electrical to MEP.'],
   ['Hard Services equipment','Is page par har Hard Services machine ki list hai, electrical se lekar MEP tak.'],
   'इस page पर हर Hard Services machine की list है, electrical से लेकर MEP तक।',
   'इस पेज पर हर हार्ड सर्विसेज़ मशीन की लिस्ट है, इलेक्ट्रिकल से लेकर एमईपी तक।'),
  frame('catalogue-cards','cards','point',
   ['One card for each machine','Each card gives a short description, its major assemblies and how many maintenance checklists it has.'],
   ['Har machine ka ek card','Har card mein chhota description hai, major assemblies aur maintenance checklists kitni hain.'],
   'हर card में छोटा description है, major assemblies और maintenance checklists कितनी हैं।',
   'हर कार्ड में छोटा डिस्क्रिप्शन है, मेजर असेंबलीज़ और मेंटेनेंस चेकलिस्ट्स कितनी हैं।'),
  frame('catalogue-open','open','tap',
   ['Open the equipment lab','Tap Open equipment lab on a card. The machine opens in 3D, and its own guide starts.'],
   ['Equipment lab kholo','Card par Open equipment lab dabao. Machine 3D mein khulegi aur uska apna guide shuru hoga.'],
   'Card पर Open equipment lab दबाओ। Machine 3D में खुलेगी और उसका अपना guide शुरू होगा।',
   'कार्ड पर ओपन इक्विपमेंट लैब दबाओ। मशीन थ्री-डी में खुलेगी और उसका अपना गाइड शुरू होगा।'),
  toolsStep
 ],
 'hard-checklist':[
  frame('checklists-title','title','point',
   ['Maintenance learning','Here you choose a maintenance checklist for a Hard Services machine.'],
   ['Maintenance learning','Yahan aap Hard Services machine ke liye maintenance checklist chunte ho.'],
   'यहाँ आप Hard Services machine के लिए maintenance checklist चुनते हो।',
   'यहाँ आप हार्ड सर्विसेज़ मशीन के लिए मेंटेनेंस चेकलिस्ट चुनते हो।'),
  frame('checklists-cards','cards','point',
   ['Three checklists for each machine','Watch each guided observation lesson first. Then identify the areas in order, with the supply isolated.'],
   ['Har machine ki teen checklists','Pehle har guided observation lesson dekho. Phir supply isolate karke areas ko order mein identify karo.'],
   'पहले हर guided observation lesson देखो। फिर supply isolate करके areas को order में identify करो।',
   'पहले हर गाइडेड ऑब्ज़र्वेशन लेसन देखो। फिर सप्लाई आइसोलेट करके एरियाज़ को ऑर्डर में आइडेंटिफ़ाई करो।'),
  frame('checklists-open','open','tap',
   ['Pick a checklist','Tap a numbered checklist. It opens with the machine in 3D, and the guide walks you through the lesson and the practice.'],
   ['Checklist chuno','Numbered checklist dabao. Machine 3D mein khulegi aur guide aapko lesson aur practice dikhayega.'],
   'Numbered checklist दबाओ। Machine 3D में खुलेगी और guide आपको lesson और practice दिखाएगा।',
   'नंबर्ड चेकलिस्ट दबाओ। मशीन थ्री-डी में खुलेगी और गाइड आपको लेसन और प्रैक्टिस दिखाएगा।'),
  toolsStep
 ]
};
