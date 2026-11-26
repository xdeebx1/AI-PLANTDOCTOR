import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { findDisease } from '../data/diseases'

const siteUrl = 'https://aiplantdoctor-six.vercel.app'

const pageMetadata = {
  '/': {
    ar: {
      title: 'نبتة | تشخيص أمراض النبات والعناية الذكية',
      description: 'حلّل صور النباتات لاكتشاف الأمراض المحتملة، واستشر دكتور نبتة للحصول على إرشادات عملية للعناية بالنباتات بالعربية والإنجليزية.',
    },
    en: {
      title: 'Nabta | Plant Disease Diagnosis & Smart Care',
      description: 'Analyze plant photos, explore possible plant diseases, and ask Dr. Nabta for practical care guidance in Arabic or English.',
    },
  },
  '/doctor': {
    ar: {
      title: 'طبيب النبات الذكي | نبتة',
      description: 'اسأل دكتور نبتة عن أمراض النباتات والعناية اليومية، أو حلّل صورة ورقة للتعرّف على الفئة الأقرب.',
    },
    en: {
      title: 'Plant Doctor and Image Analysis | Nabta',
      description: 'Ask Dr. Nabta about plant diseases and everyday care, or analyze a leaf photo to find the closest matching class.',
    },
  },
  '/encyclopedia': {
    ar: {
      title: 'موسوعة أمراض النباتات | نبتة',
      description: 'تصفّح 38 فئة من النباتات السليمة والحالات النباتية التي يغطيها نموذج نبتة.',
    },
    en: {
      title: 'Plant Disease and Health Library | Nabta',
      description: 'Explore 38 healthy plant and plant-condition classes covered by Nabta’s image classifier.',
    },
  },
  '/about': {
    ar: {
      title: 'عن نبتة وطريقة عملها',
      description: 'تعرّف على أدوات نبتة لتحليل صور النباتات، والمساعدة الحوارية، وموسوعة صحة النبات.',
    },
    en: {
      title: 'About Nabta Plant Health Assistant',
      description: 'Learn how Nabta combines plant image analysis, a botanical chat assistant, and a plant-health reference library.',
    },
  },
  '/guidelines': {
    ar: {
      title: 'إرشادات استخدام نبتة وقراءة النتائج',
      description: 'اطّلع على إرشادات قراءة نتائج تحليل النبات، ومعنى الدرجة، وحدود النصائح الزراعية.',
    },
    en: {
      title: 'Nabta Usage Guidelines and Result Information',
      description: 'Understand plant analysis scores, result limitations, and responsible use of agricultural guidance.',
    },
  },
} as const

type Language = keyof typeof pageMetadata['/']

function updateMetaContent(attribute: 'name' | 'property', name: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, name)
    document.head.append(element)
  }
  element.content = content
}

export function SeoMetadata() {
  const { pathname } = useLocation()
  const { i18n } = useTranslation()

  useEffect(() => {
    const activeLanguage = i18n.resolvedLanguage ?? i18n.language
    const language: Language = activeLanguage.startsWith('ar') ? 'ar' : 'en'
    const diseaseSlug = pathname.split('/').filter(Boolean).pop()
    const disease = pathname.startsWith('/encyclopedia/') || pathname.startsWith('/diseases/')
      ? findDisease(diseaseSlug ?? '')
      : undefined
    const copy = disease
      ? {
          title: language === 'ar'
            ? `${disease.nameAr} | موسوعة نبتة`
            : `${disease.nameEn} | Nabta Plant Health Library`,
          description: language === 'ar'
            ? `تصفّح فئة ${disease.nameAr} لنبات ${disease.plant} ضمن تصنيفات موسوعة نبتة.`
            : `Explore the ${disease.nameEn} category for ${disease.plantEn} in Nabta’s plant-health library.`,
        }
      : (pageMetadata[pathname as keyof typeof pageMetadata] ?? pageMetadata['/'])[language]
    const canonicalUrl = `${siteUrl}${pathname === '/' ? '/' : pathname}`

    document.title = copy.title
    updateMetaContent('name', 'description', copy.description)
    updateMetaContent('property', 'og:title', copy.title)
    updateMetaContent('property', 'og:description', copy.description)
    updateMetaContent('property', 'og:url', canonicalUrl)
    updateMetaContent('property', 'og:locale', language === 'ar' ? 'ar_EG' : 'en_US')
    updateMetaContent('property', 'og:locale:alternate', language === 'ar' ? 'en_US' : 'ar_EG')
    updateMetaContent(
      'property',
      'og:image:alt',
      language === 'ar'
        ? 'شعار نبتة مع عبارة رعاية أذكى لنباتاتك كل يوم'
        : 'Nabta logo with the tagline Smart care for your plants every day',
    )
    updateMetaContent('name', 'twitter:title', copy.title)
    updateMetaContent('name', 'twitter:description', copy.description)
    updateMetaContent(
      'name',
      'twitter:image:alt',
      language === 'ar'
        ? 'شعار نبتة مع عبارة رعاية أذكى لنباتاتك كل يوم'
        : 'Nabta logo with the tagline Smart care for your plants every day',
    )

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.append(canonical)
    }
    canonical.href = canonicalUrl
  }, [i18n.language, i18n.resolvedLanguage, pathname])

  return null
}
