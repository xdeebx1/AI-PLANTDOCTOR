import type { PlantDisease } from './diseases'

export interface DiseaseText {
  description: string
  symptoms: string
  causes: string
  prevention: string
  treatment: string
}
type Bilingual = { ar: DiseaseText; en: DiseaseText }

const CARE_AR = 'اتبع ملصق أي منتج مسجّل محليًا، واستشر مهندسًا زراعيًا قبل استخدام مبيد.'
const CARE_EN = 'Follow the label of any locally registered product, and ask an agronomist before using a pesticide.'

/** General reference text per condition. It is educational, not a prescription. */
const byCondition: Record<string, Bilingual> = {
  'Apple scab': {
    ar: { description: 'مرض فطري شائع يصيب أوراق وثمار التفاح، ويزداد في الربيع الرطب.', symptoms: 'بقع زيتية زيتونية على الأوراق تتحول إلى بنية، وبقع خشنة متشققة على الثمار، وتساقط مبكر للأوراق عند شدة الإصابة.', causes: 'فطر Venturia inaequalis الذي يقضي الشتاء في الأوراق المتساقطة، وتنتشر جراثيمه مع المطر والرطوبة الطويلة.', prevention: 'اجمع الأوراق المتساقطة وتخلّص منها، وقلّم الأشجار لتحسين التهوية، واختر أصنافًا مقاومة، وتجنب الري بالرش على الأوراق.', treatment: `أزل الأوراق والثمار المصابة. تُستخدم مبيدات فطرية وقائية في الربيع حسب توصية الإرشاد الزراعي المحلي. ${CARE_AR}` },
    en: { description: 'A common fungal disease of apple leaves and fruit that is worst in wet spring weather.', symptoms: 'Olive-green spots on leaves that turn brown, rough cracked scabs on fruit, and early leaf drop when severe.', causes: 'The fungus Venturia inaequalis overwinters in fallen leaves and spreads by rain splash and long periods of leaf wetness.', prevention: 'Rake and dispose of fallen leaves, prune for airflow, choose resistant varieties, and avoid overhead watering.', treatment: `Remove infected leaves and fruit. Protective fungicides are applied in spring as local extension advice recommends. ${CARE_EN}` },
  },
  'Black rot': {
    ar: { description: 'مرض فطري يسبب تعفن الأوراق والثمار في التفاح والعنب، ويحتاج إلى دفء ورطوبة.', symptoms: 'بقع بنية دائرية على الأوراق بحافة أغمق، وتعفن بني ثم أسود على الثمار التي تجف وتتحول إلى ثمار محنّطة.', causes: 'فطريات تقضي الشتاء في الثمار المحنّطة والأغصان الميتة، وتنتشر جراثيمها مع المطر.', prevention: 'أزل الثمار المحنّطة والأغصان الميتة، وقلّم لتحسين التهوية، وحافظ على نظافة الأرض حول النبات.', treatment: `اقطع الأجزاء المصابة وأتلفها بعيدًا عن البستان. قد تفيد المبيدات الفطرية الوقائية عند بداية الموسم. ${CARE_AR}` },
    en: { description: 'A fungal disease that rots leaves and fruit of apple and grape, favoured by warm, wet weather.', symptoms: 'Round brown leaf spots with a darker edge, and fruit that rots brown then black and dries into hard mummies.', causes: 'Fungi overwinter in mummified fruit and dead wood and spread by rain splash.', prevention: 'Remove mummified fruit and dead wood, prune for airflow, and keep the ground around the plant clean.', treatment: `Cut out infected parts and destroy them away from the orchard. Protective fungicides early in the season can help. ${CARE_EN}` },
  },
  'Cedar apple rust': {
    ar: { description: 'مرض صدأ فطري يحتاج إلى نباتين مضيفين: التفاح وأشجار العرعر.', symptoms: 'بقع صفراء برتقالية زاهية على الأوراق، وقد تظهر نتوءات صغيرة على الجهة السفلية، وقد تتشوه الثمار.', causes: 'فطر Gymnosporangium الذي يكمل دورة حياته بين العرعر والتفاح، وتنتقل جراثيمه بالهواء في الربيع.', prevention: 'ازرع أصنافًا مقاومة، وابتعد قدر الإمكان عن أشجار العرعر القريبة، وأزل الأورام الفطرية عن العرعر.', treatment: `الأوراق المصابة لا تُشفى، والهدف حماية الأوراق الجديدة بمبيدات وقائية في الربيع حسب الإرشاد المحلي. ${CARE_AR}` },
    en: { description: 'A fungal rust that needs two hosts to complete its life cycle: apple and juniper (cedar) trees.', symptoms: 'Bright yellow-orange spots on leaves, small tube-like growths underneath, and sometimes distorted fruit.', causes: 'The fungus Gymnosporangium moves between juniper and apple, with spores carried by wind in spring.', prevention: 'Plant resistant varieties, keep apples away from nearby junipers where possible, and remove the galls from junipers.', treatment: `Infected leaves do not recover; the aim is to protect new growth with protective sprays in spring as local advice recommends. ${CARE_EN}` },
  },
  'Powdery mildew': {
    ar: { description: 'مرض فطري يغطي الأوراق بمسحوق أبيض، ويصيب الكرز والقرع وغيرهما.', symptoms: 'طبقة بيضاء رمادية دقيقة على سطح الورقة، ثم اصفرار وتجعد وجفاف الأوراق وضعف النمو.', causes: 'فطريات البياض الدقيقي، وتنتشر مع الجو الدافئ الجاف نهارًا والرطب ليلًا وقلة التهوية.', prevention: 'اترك مسافات كافية بين النباتات، وقلّم لتحسين التهوية، وروِ عند الجذور في الصباح، واختر أصنافًا مقاومة.', treatment: `أزل الأوراق الأكثر إصابة. تفيد المنتجات الفطرية الموصى بها محليًا في بداية ظهور المرض. ${CARE_AR}` },
    en: { description: 'A fungal disease that coats leaves in a white powder, affecting cherry, squash and many other plants.', symptoms: 'A fine white-grey film on the leaf surface, then yellowing, curling, drying leaves and weak growth.', causes: 'Powdery mildew fungi, which spread in warm dry days with humid nights and poor airflow.', prevention: 'Space plants well, prune for airflow, water at the roots in the morning, and choose resistant varieties.', treatment: `Remove the worst-affected leaves. Locally recommended fungicides help when used at the first signs. ${CARE_EN}` },
  },
  'Gray leaf spot': {
    ar: { description: 'مرض فطري يصيب أوراق الذرة ويقلل المحصول في المواسم الرطبة.', symptoms: 'بقع مستطيلة رمادية إلى بنية بين العروق، تتجمع وتجفف الورقة كلها في الإصابات الشديدة.', causes: 'فطر Cercospora zeae-maydis الذي يبقى في بقايا محصول الذرة السابق، ويزداد مع الرطوبة العالية.', prevention: 'ادفن بقايا المحصول أو أزلها، وبدّل المحاصيل بدل زراعة الذرة بعد الذرة، واختر هجنًا مقاومة.', treatment: `عند الإصابة المبكرة الشديدة قد يُنصح برش مبيد فطري حسب الإرشاد المحلي. ${CARE_AR}` },
    en: { description: 'A fungal disease of corn leaves that cuts yield in humid seasons.', symptoms: 'Long rectangular grey to tan spots between the veins that merge and dry out the whole leaf when severe.', causes: 'The fungus Cercospora zeae-maydis survives in residue from the previous corn crop and thrives in high humidity.', prevention: 'Bury or remove crop residue, rotate crops instead of corn after corn, and choose resistant hybrids.', treatment: `For severe early infection a fungicide spray may be advised by local extension. ${CARE_EN}` },
  },
  'Common rust': {
    ar: { description: 'مرض صدأ فطري شائع في الذرة، ينتشر مع الأجواء الباردة الرطبة.', symptoms: 'بثرات صغيرة بنية محمرة بارزة على الجهتين من الورقة، تخرج منها جراثيم تشبه المسحوق الصدئ.', causes: 'فطر Puccinia sorghi، وتنتقل جراثيمه مع الرياح لمسافات طويلة.', prevention: 'ازرع هجنًا مقاومة، وتجنب الزراعة المتأخرة، وراقب الحقل مبكرًا.', treatment: `غالبًا لا تحتاج الإصابة الخفيفة إلى علاج. وعند الإصابة الشديدة قبل التزهير يُستشار المرشد الزراعي بشأن المبيدات. ${CARE_AR}` },
    en: { description: 'A common fungal rust of corn that spreads in cool, humid weather.', symptoms: 'Small raised reddish-brown pustules on both leaf sides that release rusty powder-like spores.', causes: 'The fungus Puccinia sorghi, whose spores travel long distances on the wind.', prevention: 'Plant resistant hybrids, avoid late planting, and scout the field early.', treatment: `Light infections often need no treatment. For severe infection before tasseling, ask extension about fungicides. ${CARE_EN}` },
  },
  'Northern leaf blight': {
    ar: { description: 'لفحة فطرية تصيب أوراق الذرة وتقلل المساحة الورقية التي تغذي الحبوب.', symptoms: 'بقع طويلة رمادية خضراء على شكل سيجار تكبر وتتحول إلى بنية، وتجفف الأوراق من الأسفل إلى الأعلى.', causes: 'فطر Exserohilum turcicum الذي يبقى في بقايا الذرة، ويزداد مع الرطوبة والحرارة المعتدلة.', prevention: 'استخدم أصنافًا مقاومة، وبدّل المحاصيل، وتخلص من بقايا المحصول السابق.', treatment: `قد تُستخدم المبيدات الفطرية عند ظهور المرض مبكرًا على الأوراق العليا حسب الإرشاد المحلي. ${CARE_AR}` },
    en: { description: 'A fungal blight of corn leaves that reduces the leaf area feeding the grain.', symptoms: 'Long cigar-shaped grey-green lesions that turn tan and dry out leaves from the bottom of the plant upward.', causes: 'The fungus Exserohilum turcicum survives in corn residue and thrives in humid, moderately warm weather.', prevention: 'Use resistant varieties, rotate crops, and clear residue from the last crop.', treatment: `Fungicides may be used when the disease appears early on the upper leaves, as local extension advises. ${CARE_EN}` },
  },
  'Esca (Black Measles)': {
    ar: { description: 'مرض خشبي مزمن في العنب تسببه فطريات تعيش داخل الخشب.', symptoms: 'مناطق صفراء وبنية بين عروق الأوراق تشبه جلد النمر، وبقع سوداء صغيرة على الحبات، وقد تموت الكرمة.', causes: 'مجموعة فطريات تدخل عبر جروح التقليم وتتطور ببطء داخل الخشب.', prevention: 'قلّم في الطقس الجاف، وعقّم الأدوات، واحمِ جروح التقليم الكبيرة، وأزل الكروم الميتة.', treatment: 'لا يوجد علاج شافٍ بعد ظهور الأعراض. تُقطع الأجزاء المصابة وتُحرق، ويُستشار المختص لتقدير حالة الكرمة.' },
    en: { description: 'A chronic wood disease of grapevines caused by fungi living inside the wood.', symptoms: 'Yellow and brown tiger-stripe patterns between leaf veins, small dark spots on berries, and in time vine death.', causes: 'A group of fungi that enter through pruning wounds and develop slowly inside the wood.', prevention: 'Prune in dry weather, disinfect tools, protect large pruning wounds, and remove dead vines.', treatment: 'There is no cure once symptoms show. Infected wood is cut out and burned, and a specialist can judge the vine’s condition.' },
  },
  'Leaf blight': {
    ar: { description: 'تبقع فطري على أوراق العنب يضعف الكرمة إذا تكرر موسمًا بعد موسم.', symptoms: 'بقع بنية غير منتظمة على الأوراق تحيط بها حواف صفراء، ثم جفاف الأنسجة وتساقط الأوراق.', causes: 'فطر Isariopsis (Pseudocercospora) الذي ينتشر مع المطر والرطوبة العالية.', prevention: 'حسّن التهوية بالتقليم، وتجنب بلل الأوراق الطويل، وأزل الأوراق المتساقطة.', treatment: `أزل الأوراق المصابة، وقد تفيد المبيدات الفطرية الوقائية حسب الإرشاد المحلي. ${CARE_AR}` },
    en: { description: 'A fungal leaf spot of grape that weakens the vine if it repeats season after season.', symptoms: 'Irregular brown spots with yellow halos, then dry tissue and leaf drop.', causes: 'The fungus Isariopsis (Pseudocercospora), spread by rain and high humidity.', prevention: 'Improve airflow by pruning, avoid long leaf wetness, and remove fallen leaves.', treatment: `Remove infected leaves; protective fungicides may help as local advice recommends. ${CARE_EN}` },
  },
  'Huanglongbing (Citrus greening)': {
    ar: { description: 'مرض بكتيري خطير يصيب الحمضيات ولا يوجد له علاج حتى اليوم.', symptoms: 'اصفرار غير متماثل على الورقة (تبقع)، وثمار صغيرة مشوهة غير ناضجة بمذاق مرّ، وتراجع الشجرة تدريجيًا.', causes: 'بكتيريا تنتقل بحشرة psyllid الحمضيات وبتطعيم أغصان مصابة.', prevention: 'استخدم شتلات سليمة معتمدة، وراقب الحشرة وكافحها، وأبلغ الجهة الزراعية عند الشك.', treatment: 'لا يوجد علاج شافٍ. تُزال الأشجار المصابة غالبًا وفق تعليمات الجهة الزراعية لمنع العدوى. تواصل مع مختص فورًا.' },
    en: { description: 'A serious bacterial disease of citrus for which there is currently no cure.', symptoms: 'Asymmetrical blotchy yellowing of leaves, small lopsided green fruit with a bitter taste, and gradual decline of the tree.', causes: 'A bacterium carried by the Asian citrus psyllid and by grafting infected wood.', prevention: 'Plant certified disease-free trees, monitor and control the psyllid, and report suspected cases to the agricultural authority.', treatment: 'There is no cure. Infected trees are usually removed under the agricultural authority’s instructions to stop spread. Contact a specialist right away.' },
  },
  'Bacterial spot': {
    ar: { description: 'مرض بكتيري يصيب الخوخ والفلفل والطماطم ويزداد مع المطر والرذاذ.', symptoms: 'بقع صغيرة مائية تتحول إلى بنية أو سوداء على الأوراق، وقد تتثقب، وبقع خشنة على الثمار، وتساقط الأوراق.', causes: 'بكتيريا Xanthomonas تنتقل بالماء والبذور المصابة والأدوات، وتزداد مع الدفء والرطوبة.', prevention: 'استخدم بذورًا وشتلات سليمة، وتجنب الري بالرش، وبدّل المحاصيل، ولا تعمل بين النباتات وهي مبللة.', treatment: `أزل الأوراق المصابة. تساعد منتجات النحاس الموصى بها محليًا على إبطاء الانتشار لكنها لا تشفي. ${CARE_AR}` },
    en: { description: 'A bacterial disease of peach, pepper and tomato that grows worse with rain and splashing water.', symptoms: 'Small water-soaked spots that turn brown or black, sometimes with holes, rough spots on fruit, and leaf drop.', causes: 'Xanthomonas bacteria spread by water, infected seed and tools, and thrive in warm, wet weather.', prevention: 'Use clean seed and healthy transplants, avoid overhead watering, rotate crops, and do not work among wet plants.', treatment: `Remove infected leaves. Locally recommended copper products can slow spread but do not cure. ${CARE_EN}` },
  },
  'Early blight': {
    ar: { description: 'مرض فطري يصيب الطماطم والبطاطس ويبدأ عادة من الأوراق السفلى القديمة.', symptoms: 'بقع بنية بحلقات متداخلة تشبه الهدف على الأوراق السفلى، يحيط بها اصفرار، ثم تساقط الأوراق.', causes: 'فطر Alternaria solani الذي يبقى في بقايا النبات والتربة، ويزداد مع تناوب الرطوبة والدفء.', prevention: 'بدّل المحاصيل، وأزل البقايا، وسمّد جيدًا، وروِ عند الجذور، وأبعد الأوراق السفلى عن التربة.', treatment: `انزع الأوراق المصابة مبكرًا. قد تُستخدم مبيدات فطرية وقائية حسب الإرشاد المحلي. ${CARE_AR}` },
    en: { description: 'A fungal disease of tomato and potato that usually starts on the older, lower leaves.', symptoms: 'Brown spots with target-like concentric rings on lower leaves, surrounded by yellowing, then leaf drop.', causes: 'The fungus Alternaria solani survives in plant debris and soil and thrives with alternating moisture and warmth.', prevention: 'Rotate crops, remove debris, feed plants well, water at the roots, and keep lower leaves off the soil.', treatment: `Remove infected leaves early. Protective fungicides may be used as local advice recommends. ${CARE_EN}` },
  },
  'Late blight': {
    ar: { description: 'مرض سريع الانتشار يصيب الطماطم والبطاطس ويمكنه تدمير الحقل في أيام باردة رطبة.', symptoms: 'بقع كبيرة مائية داكنة تتحول إلى بنية على الأوراق، وزغب أبيض أسفلها في الرطوبة، وتعفن الثمار والدرنات.', causes: 'الكائن الشبيه بالفطر Phytophthora infestans، وينتشر مع الندى والمطر والطقس البارد الرطب.', prevention: 'استخدم بذورًا ودرنات سليمة، واختر أصنافًا مقاومة، وتجنب بلل الأوراق، وأتلف النباتات المتطوعة.', treatment: `الإصابة سريعة، فأزل النباتات المصابة بشدة وأتلفها بعيدًا عن الحقل ولا تصنّعها سمادًا. استشر المختص فورًا بشأن المبيدات الموصى بها. ${CARE_AR}` },
    en: { description: 'A fast-spreading disease of tomato and potato that can wipe out a crop in a few cool, wet days.', symptoms: 'Large dark water-soaked patches that turn brown on leaves, white fuzz underneath in humidity, and rotting fruit and tubers.', causes: 'The water mould Phytophthora infestans, spread by dew, rain and cool humid weather.', prevention: 'Use clean seed tubers, choose resistant varieties, avoid wet foliage, and destroy volunteer plants.', treatment: `It moves fast, so remove badly infected plants and destroy them away from the field; do not compost them. Ask a specialist at once about recommended fungicides. ${CARE_EN}` },
  },
  'Leaf scorch': {
    ar: { description: 'مرض فطري يصيب أوراق الفراولة ويجعلها تبدو محترقة.', symptoms: 'بقع أرجوانية صغيرة تكبر وتتحول إلى بنية مع حافة داكنة، ثم جفاف الورقة والتفافها.', causes: 'فطر Diplocarpon earlianum، ويزداد مع المطر والرطوبة وازدحام النباتات.', prevention: 'ازرع شتلات سليمة، واترك مسافات للتهوية، وأزل الأوراق القديمة بعد الحصاد، وروِ عند الجذور.', treatment: `انزع الأوراق المصابة. قد تُستخدم مبيدات فطرية وقائية حسب الإرشاد المحلي. ${CARE_AR}` },
    en: { description: 'A fungal disease of strawberry leaves that makes them look scorched.', symptoms: 'Small purple spots that grow and turn brown with a dark edge, then dry, curling leaves.', causes: 'The fungus Diplocarpon earlianum, favoured by rain, humidity and crowded plants.', prevention: 'Plant clean transplants, space for airflow, clear old leaves after harvest, and water at the roots.', treatment: `Remove infected leaves. Protective fungicides may be used as local advice recommends. ${CARE_EN}` },
  },
  'Leaf mold': {
    ar: { description: 'مرض فطري شائع في الطماطم المحمية والبيوت الرطبة قليلة التهوية.', symptoms: 'بقع صفراء باهتة على الوجه العلوي للورقة وطبقة زيتونية مخملية على الوجه السفلي، ثم جفاف الورقة.', causes: 'فطر Passalora fulva، ويزداد مع رطوبة هواء عالية وتهوية ضعيفة.', prevention: 'هوِّ البيت المحمي جيدًا، وخفّف الأوراق، وتجنب بلل الأوراق، واختر أصنافًا مقاومة.', treatment: `أزل الأوراق المصابة وخفّض الرطوبة. ${CARE_AR}` },
    en: { description: 'A common fungal disease of greenhouse tomatoes and humid, poorly ventilated spaces.', symptoms: 'Pale yellow spots on the top of the leaf and an olive velvety coat underneath, then dry leaves.', causes: 'The fungus Passalora fulva, favoured by high humidity and weak ventilation.', prevention: 'Ventilate the greenhouse well, thin the leaves, avoid wet foliage, and choose resistant varieties.', treatment: `Remove infected leaves and lower the humidity. ${CARE_EN}` },
  },
  'Septoria leaf spot': {
    ar: { description: 'مرض فطري شائع يسبب تساقط أوراق الطماطم السفلية ويضعف الحمل.', symptoms: 'بقع صغيرة دائرية رمادية المركز وبنية الحافة تحمل نقاطًا سوداء دقيقة، تبدأ في الأوراق السفلى.', causes: 'فطر Septoria lycopersici الذي يبقى في بقايا النبات، وينتشر برذاذ الماء.', prevention: 'بدّل المحاصيل، وأزل البقايا، وغطِّ التربة بالنشارة، وروِ عند الجذور.', treatment: `انزع الأوراق المصابة مبكرًا. ${CARE_AR}` },
    en: { description: 'A common fungal disease that strips the lower leaves of tomato plants and weakens the crop.', symptoms: 'Small round spots with grey centres and dark edges holding tiny black dots, starting on the lower leaves.', causes: 'The fungus Septoria lycopersici survives in plant debris and spreads by water splash.', prevention: 'Rotate crops, remove debris, mulch the soil, and water at the roots.', treatment: `Remove infected leaves early. ${CARE_EN}` },
  },
  'Two-spotted spider mite': {
    ar: { description: 'آفة حشرية دقيقة (عنكبوت أحمر) تمتص عصارة الأوراق في الجو الحار الجاف.', symptoms: 'نقاط صفراء صغيرة على الأوراق، ثم لون برونزي، وخيوط حريرية رفيعة أسفل الورقة، وجفاف وتساقط.', causes: 'أكاروس Tetranychus urticae الذي يتكاثر بسرعة في الحرارة العالية وقلة الرطوبة والغبار.', prevention: 'افحص أسفل الأوراق باستمرار، وتجنب الإجهاد المائي والغبار، وحافظ على الأعداء الطبيعية.', treatment: `رشّ الماء على أسفل الأوراق يقلل العدد. تُستخدم مبيدات الأكاروس الموصى بها محليًا عند اللزوم. ${CARE_AR}` },
    en: { description: 'A tiny pest mite that sucks leaf sap in hot, dry weather.', symptoms: 'Small yellow speckles on leaves, then a bronze colour, fine silky webbing under the leaf, and drying and leaf drop.', causes: 'The mite Tetranychus urticae multiplies quickly in heat, low humidity and dust.', prevention: 'Check the underside of leaves often, avoid water stress and dust, and protect natural enemies.', treatment: `A water spray on the underside of leaves reduces numbers. Locally recommended miticides are used if needed. ${CARE_EN}` },
  },
  'Target spot': {
    ar: { description: 'مرض فطري يصيب أوراق وثمار الطماطم في الجو الدافئ الرطب.', symptoms: 'بقع بنية بحلقات متداخلة تشبه الهدف على الأوراق، وقد تظهر بقع غائرة على الثمار.', causes: 'فطر Corynespora cassiicola الذي يبقى في البقايا ويزداد مع الرطوبة الطويلة.', prevention: 'حسّن التهوية، وتجنب بلل الأوراق، وبدّل المحاصيل، وأزل البقايا.', treatment: `أزل الأوراق المصابة. ${CARE_AR}` },
    en: { description: 'A fungal disease of tomato leaves and fruit in warm, humid weather.', symptoms: 'Brown spots with concentric target-like rings on leaves, and sunken spots on fruit in some cases.', causes: 'The fungus Corynespora cassiicola survives in debris and thrives with long leaf wetness.', prevention: 'Improve airflow, avoid wet foliage, rotate crops, and remove debris.', treatment: `Remove infected leaves. ${CARE_EN}` },
  },
  'Tomato yellow leaf curl virus': {
    ar: { description: 'مرض فيروسي خطير يصيب الطماطم وينتقل بالذبابة البيضاء.', symptoms: 'اصفرار حواف الأوراق وتجعدها لأعلى، وتقزم النبات، وقلة الإزهار والثمار.', causes: 'فيروس تجعد واصفرار أوراق الطماطم، وتنقله الذبابة البيضاء.', prevention: 'استخدم شتلات سليمة، وغطِّ المشتل بشبك ناعم، وكافح الذبابة البيضاء، واختر أصنافًا مقاومة.', treatment: 'لا يوجد علاج للفيروس. تُقلع النباتات المصابة وتُتلف، وتُكافح الذبابة البيضاء لحماية باقي النباتات.' },
    en: { description: 'A serious viral disease of tomato carried by the whitefly.', symptoms: 'Yellowing, upward-curling leaf edges, stunted plants, and few flowers and fruit.', causes: 'Tomato yellow leaf curl virus, transmitted by whiteflies.', prevention: 'Use clean transplants, cover nurseries with fine mesh, control whiteflies, and choose resistant varieties.', treatment: 'There is no cure for the virus. Infected plants are pulled out and destroyed, and whiteflies are controlled to protect the rest.' },
  },
  'Tomato mosaic virus': {
    ar: { description: 'مرض فيروسي ينتقل بسهولة بالملامسة والأدوات والبذور.', symptoms: 'تبرقش الأوراق بين الأخضر الفاتح والداكن، وتشوه وتجعد، وتقزم، وثمار غير منتظمة النضج.', causes: 'فيروس موزاييك الطماطم، ويبقى في بقايا النبات وعلى الأيدي والأدوات.', prevention: 'استخدم بذورًا نظيفة، واغسل اليدين والأدوات، ولا تدخن قرب النباتات، وبدّل المحاصيل، واختر أصنافًا مقاومة.', treatment: 'لا يوجد علاج. تُقلع النباتات المصابة وتُتلف، وتُعقَّم الأدوات والأيدي بعد لمسها.' },
    en: { description: 'A viral disease that spreads easily on hands, tools and seed.', symptoms: 'Light and dark green mottling of leaves, distortion and curling, stunting, and unevenly ripening fruit.', causes: 'Tomato mosaic virus, which persists in plant debris and on hands and tools.', prevention: 'Use clean seed, wash hands and tools, avoid smoking near plants, rotate crops, and choose resistant varieties.', treatment: 'There is no cure. Infected plants are pulled out and destroyed, and tools and hands are cleaned after touching them.' },
  },
}

const healthy = (plantAr: string, plantEn: string): Bilingual => ({
  ar: {
    description: `ورقة ${plantAr} تبدو سليمة، وهذه هي الحالة المرجعية التي يقارن بها النموذج الأوراق المصابة.`,
    symptoms: 'لون أخضر منتظم، وسطح متماسك بلا بقع أو تغير في اللون، وبلا ثقوب أو تجعد أو تشوه.',
    causes: 'لا توجد إصابة ظاهرة. النمو الجيد يعتمد على الري المنتظم والتغذية والضوء الكافي.',
    prevention: 'روِ عند الجذور، وحافظ على تهوية جيدة، وافحص الأوراق أسبوعيًا، وأزل الأوراق التالفة، واستخدم شتلات سليمة.',
    treatment: 'لا يلزم علاج. استمر في العناية المنتظمة، وصوّر الورقة من جديد إذا ظهرت أي أعراض.',
  },
  en: {
    description: `A ${plantEn.toLowerCase()} leaf that looks healthy. This is the reference condition the model compares diseased leaves against.`,
    symptoms: 'Even green colour, a firm surface with no spots or colour change, and no holes, curling or distortion.',
    causes: 'No visible infection. Good growth depends on regular watering, nutrition and enough light.',
    prevention: 'Water at the roots, keep good airflow, check leaves weekly, remove damaged leaves, and use clean planting stock.',
    treatment: 'No treatment is needed. Keep up regular care and photograph the leaf again if any symptoms appear.',
  },
})

export function getDiseaseText(item: PlantDisease, lang: 'ar' | 'en'): DiseaseText {
  const entry = item.status === 'healthy' ? healthy(item.plant, item.plantEn) : byCondition[item.nameEn]
  return (entry ?? healthy(item.plant, item.plantEn))[lang]
}
