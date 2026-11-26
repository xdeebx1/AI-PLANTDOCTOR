export type DiseaseStatus = 'healthy' | 'diseased'

export interface PlantDisease {
  id: string
  slug: string
  plant: string
  plantEn: string
  nameAr: string
  nameEn: string
  status: DiseaseStatus
  type: string
  image: string
  description: string
  symptoms: string
  causes: string
  prevention: string
  treatment: string
}

const rows = [
  ['Apple___Apple_scab','تفاح','Apple','جرب التفاح','Apple scab','diseased','تفاح'],
  ['Apple___Black_rot','تفاح','Apple','العفن الأسود','Black rot','diseased','تفاح'],
  ['Apple___Cedar_apple_rust','تفاح','Apple','صدأ التفاح والعرعر','Cedar apple rust','diseased','تفاح'],
  ['Apple___healthy','تفاح','Apple','تفاح سليمة','Healthy','healthy','تفاح'],
  ['Blueberry___healthy','توت بري','Blueberry','توت بري سليم','Healthy','healthy','توت'],
  ['Cherry_(including_sour)___Powdery_mildew','كرز','Cherry','البياض الدقيقي','Powdery mildew','diseased','كرز'],
  ['Cherry_(including_sour)___healthy','كرز','Cherry','كرز سليم','Healthy','healthy','كرز'],
  ['Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot','ذرة','Corn','تبقع الأوراق الرمادي','Gray leaf spot','diseased','ذرة'],
  ['Corn_(maize)___Common_rust_','ذرة','Corn','صدأ الذرة الشائع','Common rust','diseased','ذرة'],
  ['Corn_(maize)___Northern_Leaf_Blight','ذرة','Corn','لفحة الأوراق الشمالية','Northern leaf blight','diseased','ذرة'],
  ['Corn_(maize)___healthy','ذرة','Corn','ذرة سليمة','Healthy','healthy','ذرة'],
  ['Grape___Black_rot','عنب','Grape','العفن الأسود','Black rot','diseased','عنب'],
  ['Grape___Esca_(Black_Measles)','عنب','Grape','الإسكا — جدري العنب الأسود','Esca (Black Measles)','diseased','عنب'],
  ['Grape___Leaf_blight_(Isariopsis_Leaf_Spot)','عنب','Grape','لفحة أوراق العنب','Leaf blight','diseased','عنب'],
  ['Grape___healthy','عنب','Grape','عنب سليم','Healthy','healthy','عنب'],
  ['Orange___Haunglongbing_(Citrus_greening)','برتقال','Orange','التنكس الأخضر للحمضيات','Huanglongbing (Citrus greening)','diseased','حمضيات'],
  ['Peach___Bacterial_spot','خوخ','Peach','التبقع البكتيري','Bacterial spot','diseased','خوخ'],
  ['Peach___healthy','خوخ','Peach','خوخ سليم','Healthy','healthy','خوخ'],
  ['Pepper,_bell___Bacterial_spot','فلفل حلو','Pepper','التبقع البكتيري','Bacterial spot','diseased','فلفل'],
  ['Pepper,_bell___healthy','فلفل حلو','Pepper','فلفل حلو سليم','Healthy','healthy','فلفل'],
  ['Potato___Early_blight','بطاطس','Potato','اللفحة المبكرة','Early blight','diseased','بطاطس'],
  ['Potato___Late_blight','بطاطس','Potato','اللفحة المتأخرة','Late blight','diseased','بطاطس'],
  ['Potato___healthy','بطاطس','Potato','بطاطس سليمة','Healthy','healthy','بطاطس'],
  ['Raspberry___healthy','توت العليق','Raspberry','توت العليق سليم','Healthy','healthy','توت'],
  ['Soybean___healthy','فول الصويا','Soybean','فول الصويا سليم','Healthy','healthy','محاصيل بقولية'],
  ['Squash___Powdery_mildew','قرع','Squash','البياض الدقيقي','Powdery mildew','diseased','قرع'],
  ['Strawberry___Leaf_scorch','فراولة','Strawberry','احتراق الأوراق','Leaf scorch','diseased','فراولة'],
  ['Strawberry___healthy','فراولة','Strawberry','فراولة سليمة','Healthy','healthy','فراولة'],
  ['Tomato___Bacterial_spot','طماطم','Tomato','التبقع البكتيري','Bacterial spot','diseased','طماطم'],
  ['Tomato___Early_blight','طماطم','Tomato','اللفحة المبكرة','Early blight','diseased','طماطم'],
  ['Tomato___Late_blight','طماطم','Tomato','اللفحة المتأخرة','Late blight','diseased','طماطم'],
  ['Tomato___Leaf_Mold','طماطم','Tomato','عفن أوراق الطماطم','Leaf mold','diseased','طماطم'],
  ['Tomato___Septoria_leaf_spot','طماطم','Tomato','تبقع الأوراق السبتوري','Septoria leaf spot','diseased','طماطم'],
  ['Tomato___Spider_mites Two-spotted_spider_mite','طماطم','Tomato','العنكبوت الأحمر ذو البقعتين','Two-spotted spider mite','diseased','طماطم'],
  ['Tomato___Target_Spot','طماطم','Tomato','بقعة الهدف','Target spot','diseased','طماطم'],
  ['Tomato___Tomato_Yellow_Leaf_Curl_Virus','طماطم','Tomato','فيروس تجعد الأوراق الأصفر','Tomato yellow leaf curl virus','diseased','طماطم'],
  ['Tomato___Tomato_mosaic_virus','طماطم','Tomato','فيروس موزاييك الطماطم','Tomato mosaic virus','diseased','طماطم'],
  ['Tomato___healthy','طماطم','Tomato','طماطم سليمة','Healthy','healthy','طماطم'],
] as const

export const diseases: PlantDisease[] = rows.map(([id, plant, plantEn, nameAr, nameEn, status, type]) => {
  const slug = id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return {
    id,
    slug,
    plant,
    plantEn,
    nameAr,
    nameEn,
    status,
    type,
    image: `/images/classes/${slug}.jpg`,
    description: 'فئة مدعومة في موسوعة نبتة، وهي مطابقة لأسماء الفئات الـ38 للنموذج المدرَّب.',
    symptoms: 'قيد المراجعة',
    causes: 'قيد المراجعة',
    prevention: 'قيد المراجعة',
    treatment: 'قيد المراجعة',
  }
})

export const CLASS_NAMES = diseases.map((item) => item.id)

export function findDisease(slug: string) {
  return diseases.find((item) => item.slug === slug)
}
