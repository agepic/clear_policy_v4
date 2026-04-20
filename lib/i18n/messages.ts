/*
 * =============================================================================
 * UI MESSAGES / TRANSLATIONS — lib/i18n/messages.ts
 * =============================================================================
 *
 * This file contains ALL the text that appears in the user interface,
 * in BOTH languages (English and Arabic).
 *
 * HOW THE TRANSLATION SYSTEM WORKS:
 * Instead of writing text directly in our components (like <h1>Welcome back</h1>),
 * we use a key: <h1>{t("login.welcomeBack")}</h1>
 *
 * The t() function looks up the key in this file and returns the text in
 * the user's current language:
 *   - English user → t("login.welcomeBack") → "Welcome back"
 *   - Arabic user  → t("login.welcomeBack") → "مرحبًا بعودتك"
 *
 * STRUCTURE:
 * The messages are organized by page/section:
 *   - brand    → app name and logo alt text
 *   - lang     → language switcher labels
 *   - common   → shared text used on multiple pages (loading, copy, etc.)
 *   - home     → everything on the main/home page
 *   - login    → everything on the login/signup page
 *
 * TO ADD A NEW TEXT:
 * 1. Add the English version under tree.en.yourSection.yourKey
 * 2. Add the Arabic version under tree.ar.yourSection.yourKey
 * 3. Use it in a component: t("yourSection.yourKey")
 *
 * "as const" at the end tells TypeScript to treat all strings as exact literal
 * types (not just "string"), which helps catch typos at compile time.
 * =============================================================================
 */

import type { Locale } from "./constants";
import { t, type MessageTree } from "./t";

/*
 * THE MAIN TRANSLATIONS OBJECT
 * Contains every piece of UI text in both English ("en") and Arabic ("ar").
 */
const tree = {
  // ===========================
  // ENGLISH TRANSLATIONS
  // ===========================
  en: {
    brand: {
      logoAlt: "Clear Policy",
      name: "Clear Policy",
    },
    lang: {
      en: "EN",
      ar: "عربي",
    },
    common: {
      loading: "Loading…",
      copied: "Copied!",
      copy: "Copy",
    },
    home: {
      logout: "Log out",
      aiBadge: "AI policy assistant",
      heroTitle: "Understand any Terms & Conditions in minutes.",
      heroSubtitle:
        "Choose how you want to provide the policy, and Clear Policy will summarize the key points, risks, and fine print using AI.",
      shortcutsTitle: "Quick service shortcuts",
      modeAppLabel: "Search for an app",
      modeAppDesc: "Type the name and we'll look for its terms.",
      modeFileLabel: "Upload a file",
      modeFileDesc: "PDF or text document with the policy.",
      modeLinkLabel: "Paste a link",
      modeLinkDesc: "Direct URL to the terms or privacy policy page.",
      labelApp: "App or service name",
      placeholderApp: "e.g. Instagram, Netflix, Spotify",
      hintApp:
        "We'll try to find the official terms page for this service.",
      labelLink: "Link to Terms & Conditions",
      placeholderLink: "https://example.com/terms",
      hintLink:
        "Paste the URL of the policy or terms page you want summarized.",
      labelFile: "Upload policy file",
      hintFile:
        "Supported: PDF and plain text files. Please avoid password-protected documents.",
      selectedFile: "Selected:",
      recent: "Recent",
      submit: "Summarize policy",
      submitting: "Summarizing...",
      llmDisclaimer:
        "Powered by large language models. Always double-check important details.",
      whyTitle: "Why Clear Policy?",
      whyIntro:
        "Policies are written for lawyers. Clear Policy rewrites them for humans, so you can quickly see what you're agreeing to.",
      whyBullet1: "See data collection and sharing at a glance.",
      whyBullet2: "Understand billing, renewals, and cancellation rules.",
      whyBullet3: 'Spot potential red flags before you click "Accept".',
      summaryTitle: "Summary",
      summaryEmpty:
        "Your summary will appear here. Start by searching for an app, pasting a link, or uploading a file.",
      footer:
        "Clear Policy does not provide legal advice. Always refer to the original policy for legally binding terms.",
      errLinkRequired: "Please paste a link to the terms page.",
      errAppRequired: "Please enter an app or service name.",
      errFileRequired: "Please select a file to upload.",
      errGeneric: "Something went wrong. Please try again.",
      errServer: "Server error ({status}). Please try again.",
      errUnexpected: "Unexpected error.",
      summaryLocaleHint:
        "Interface language changed. Click \u201cRegenerate\u201d or summarize again to refresh this summary in the new language.",
      exportMainPoints: "MAIN POINTS",
      exportKeyClauses: "KEY CLAUSES",
      exportWarnings: "POTENTIAL RED FLAGS",
      riskLow: "Low Risk",
      riskMedium: "Medium Risk",
      riskHigh: "High Risk",
      regenerate: "Regenerate",
      regenerateAria: "Regenerate summary",
      copyAll: "Copy all",
      downloadSummary: "Download summary",
      sectionMainPoints: "Main points",
      sectionKeyClauses: "Key clauses",
      sectionWarnings: "Potential red flags",
      analyzedChars: "Analyzed {n} characters",
    },
    login: {
      welcomeBack: "Welcome back",
      createAccount: "Create an account",
      subtitleLogin: "Sign in to use Clear Policy.",
      subtitleSignup: "Sign up to start summarizing policies.",
      tabLogin: "Log in",
      tabSignup: "Sign up",
      email: "Email",
      password: "Password",
      confirmPassword: "Confirm password",
      placeholderEmail: "you@example.com",
      submitWait: "Please wait…",
      submitLogin: "Log in",
      submitSignup: "Create account",
      passwordHint:
        "Password must be at least 8 characters and include an uppercase letter and a number.",
      errPasswordMismatch: "Passwords do not match.",
      errPasswordWeak:
        "Password must be at least 8 characters and include at least one uppercase letter and one number.",
      errNetwork: "Network error. Please try again.",
    },
  },

  // ===========================
  // ARABIC TRANSLATIONS
  // ===========================
  ar: {
    brand: {
      logoAlt: "Clear Policy",
      name: "Clear Policy",
    },
    lang: {
      en: "EN",
      ar: "عربي",
    },
    common: {
      loading: "جاري التحميل…",
      copied: "تم النسخ!",
      copy: "نسخ",
    },
    home: {
      logout: "تسجيل الخروج",
      aiBadge: "مساعد سياسات بالذكاء الاصطناعي",
      heroTitle: "افهم أي شروط وأحكام في دقائق.",
      heroSubtitle:
        "اختر كيف تريد تقديم السياسة، وسيُلخّص Clear Policy النقاط الرئيسية والمخاطر والبنود الدقيقة باستخدام الذكاء الاصطناعي.",
      shortcutsTitle: "اختصارات خدمات سريعة",
      modeAppLabel: "البحث عن تطبيق",
      modeAppDesc: "اكتب الاسم وسنبحث عن شروطه.",
      modeFileLabel: "رفع ملف",
      modeFileDesc: "مستند PDF أو نص يحتوي السياسة.",
      modeLinkLabel: "لصق رابط",
      modeLinkDesc: "رابط مباشر لصفحة الشروط أو الخصوصية.",
      labelApp: "اسم التطبيق أو الخدمة",
      placeholderApp: "مثال: Instagram، Netflix، Spotify",
      hintApp: "سنحاول العثور على صفحة الشروط الرسمية لهذه الخدمة.",
      labelLink: "رابط الشروط والأحكام",
      placeholderLink: "https://example.com/terms",
      hintLink: "الصق عنوان صفحة السياسة أو الشروط التي تريد تلخيصها.",
      labelFile: "رفع ملف السياسة",
      hintFile:
        "المدعوم: PDF وملفات نصية عادية. تجنّب المستندات المحمية بكلمة مرور.",
      selectedFile: "المحدد:",
      recent: "الأخيرة",
      submit: "تلخيص السياسة",
      submitting: "جاري التلخيص...",
      llmDisclaimer:
        "يعتمد على نماذج لغوية كبيرة. راجع التفاصيل المهمة دائمًا.",
      whyTitle: "لماذا Clear Policy؟",
      whyIntro:
        "تُكتب السياسات للمحامين. يعيد Clear Policy صياغتها بلغة مفهومة لتعرف بسرعة ما توافق عليه.",
      whyBullet1: "اطّلع على جمع البيانات ومشاركتها بسرعة.",
      whyBullet2: "افهم الفوترة والتجديد وقواعد الإلغاء.",
      whyBullet3: "لاحظ الإشارات الحمراء المحتملة قبل الضغط على «موافق».",
      summaryTitle: "الملخص",
      summaryEmpty:
        "سيظهر الملخص هنا. ابدأ بالبحث عن تطبيق أو لصق رابط أو رفع ملف.",
      footer:
        "Clear Policy لا يقدم استشارات قانونية. ارجع دائمًا إلى السياسة الأصلية للنصوص الملزمة قانونًا.",
      errLinkRequired: "يرجى لصق رابط صفحة الشروط.",
      errAppRequired: "يرجى إدخال اسم التطبيق أو الخدمة.",
      errFileRequired: "يرجى اختيار ملف للرفع.",
      errGeneric: "حدث خطأ. يرجى المحاولة مرة أخرى.",
      errServer: "خطأ في الخادم ({status}). يرجى المحاولة مرة أخرى.",
      errUnexpected: "خطأ غير متوقع.",
      summaryLocaleHint:
        "تغيّرت لغة الواجهة. اضغط «إعادة التوليد» أو لخّص من جديد لتحديث هذا الملخص باللغة الجديدة.",
      exportMainPoints: "النقاط الرئيسية",
      exportKeyClauses: "البنود المهمة",
      exportWarnings: "إشارات تحذيرية محتملة",
      riskLow: "مخاطر منخفضة",
      riskMedium: "مخاطر متوسطة",
      riskHigh: "مخاطر عالية",
      regenerate: "إعادة التوليد",
      regenerateAria: "إعادة توليد الملخص",
      copyAll: "نسخ الكل",
      downloadSummary: "تنزيل الملخص",
      sectionMainPoints: "النقاط الرئيسية",
      sectionKeyClauses: "البنود المهمة",
      sectionWarnings: "إشارات تحذيرية محتملة",
      analyzedChars: "تم تحليل {n} حرفًا",
    },
    login: {
      welcomeBack: "مرحبًا بعودتك",
      createAccount: "إنشاء حساب",
      subtitleLogin: "سجّل الدخول لاستخدام Clear Policy.",
      subtitleSignup: "أنشئ حسابًا لبدء تلخيص السياسات.",
      tabLogin: "تسجيل الدخول",
      tabSignup: "إنشاء حساب",
      email: "البريد الإلكتروني",
      password: "كلمة المرور",
      confirmPassword: "تأكيد كلمة المرور",
      placeholderEmail: "you@example.com",
      submitWait: "يرجى الانتظار…",
      submitLogin: "تسجيل الدخول",
      submitSignup: "إنشاء الحساب",
      passwordHint:
        "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وتحتوي على حرف كبير ورقم.",
      errPasswordMismatch: "كلمتا المرور غير متطابقتين.",
      errPasswordWeak:
        "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وأن تحتوي على حرف كبير واحد على الأقل ورقم واحد على الأقل.",
      errNetwork: "خطأ في الشبكة. يرجى المحاولة مرة أخرى.",
    },
  },
} as const;

/*
 * ui() — The function that components actually call to get translations.
 *
 * It's a thin wrapper around the generic t() function, pre-configured
 * with our specific message tree.
 *
 * Usage: ui("en", "home.heroTitle") → "Understand any Terms & Conditions in minutes."
 *        ui("ar", "home.heroTitle") → "افهم أي شروط وأحكام في دقائق."
 */
export function ui(locale: Locale, path: string): string {
  return t(locale, tree as unknown as Record<Locale, MessageTree>, path);
}
