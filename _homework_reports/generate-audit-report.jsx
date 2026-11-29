/**
 * Учебный PDF-отчёт по техническому аудиту ArVa (18.11.2026).
 * Не трогает src сайта при запуске — только пишет PDF в эту папку.
 */
import React from "react";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Document, Page, View, Text, StyleSheet, Font, pdf } from "@react-pdf/renderer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const fontDir = path.join(root, "public", "fonts", "pdf");

Font.register({
  family: "ARVA-Manrope",
  fonts: [
    { src: path.join(fontDir, "Manrope-Regular.ttf"), fontWeight: 400 },
    { src: path.join(fontDir, "Manrope-Medium.ttf"), fontWeight: 500 },
    { src: path.join(fontDir, "Manrope-SemiBold.ttf"), fontWeight: 600 }
  ]
});
Font.register({
  family: "ARVA-Unbounded",
  fonts: [
    { src: path.join(fontDir, "Unbounded-Regular.ttf"), fontWeight: 400 },
    { src: path.join(fontDir, "Unbounded-Medium.ttf"), fontWeight: 500 },
    { src: path.join(fontDir, "Unbounded-SemiBold.ttf"), fontWeight: 600 }
  ]
});
Font.register({
  family: "ARVA-NotoSans",
  fonts: [
    { src: path.join(fontDir, "NotoSans-Regular.ttf"), fontWeight: 400 },
    { src: path.join(fontDir, "NotoSans-Medium.ttf"), fontWeight: 500 },
    { src: path.join(fontDir, "NotoSans-SemiBold.ttf"), fontWeight: 600 }
  ]
});

const C = {
  bg: "#F5F1EB",
  soft: "#EAE3DA",
  ink: "#292725",
  mute: "#77716B",
  accent: "#9A5B55",
  line: "rgba(41,39,37,0.12)",
  white: "#FFFFFF"
};

const bodyStack = ["ARVA-Manrope", "ARVA-NotoSans"];
const displayStack = ["ARVA-Unbounded", "ARVA-NotoSans"];

const styles = StyleSheet.create({
  page: {
    backgroundColor: C.bg,
    color: C.ink,
    paddingTop: 42,
    paddingBottom: 48,
    paddingHorizontal: 42,
    fontFamily: bodyStack,
    fontSize: 9.5,
    lineHeight: 1.45
  },
  header: {
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.line
  },
  brand: {
    fontFamily: displayStack,
    fontSize: 11,
    fontWeight: 500,
    color: C.accent,
    letterSpacing: 1.5,
    marginBottom: 6
  },
  title: {
    fontFamily: displayStack,
    fontSize: 16,
    fontWeight: 500,
    marginBottom: 4
  },
  meta: {
    fontSize: 8.5,
    color: C.mute
  },
  h2: {
    fontFamily: displayStack,
    fontSize: 11,
    fontWeight: 500,
    color: C.ink,
    marginTop: 12,
    marginBottom: 6
  },
  h3: {
    fontSize: 9.5,
    fontWeight: 600,
    color: C.accent,
    marginTop: 8,
    marginBottom: 4
  },
  p: {
    marginBottom: 5,
    color: C.ink
  },
  mute: {
    color: C.mute,
    marginBottom: 5
  },
  box: {
    backgroundColor: C.soft,
    borderRadius: 5,
    padding: 8,
    marginBottom: 8,
    marginTop: 4
  },
  statusBox: {
    backgroundColor: C.soft,
    borderLeftWidth: 3,
    borderLeftColor: C.accent,
    borderRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginVertical: 8
  },
  statusNum: {
    fontFamily: displayStack,
    fontSize: 14,
    fontWeight: 500,
    color: C.accent,
    marginBottom: 3
  },
  bullet: {
    marginBottom: 3.5,
    paddingLeft: 2
  },
  table: {
    marginTop: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 4,
    overflow: "hidden"
  },
  trHead: {
    flexDirection: "row",
    backgroundColor: C.soft,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    paddingVertical: 5,
    paddingHorizontal: 6
  },
  tr: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    paddingVertical: 4,
    paddingHorizontal: 6
  },
  trLast: {
    borderBottomWidth: 0
  },
  th: {
    fontSize: 8,
    fontWeight: 600,
    color: C.mute
  },
  td: {
    fontSize: 8.5,
    color: C.ink
  },
  c1: { width: "22%" },
  c2: { width: "48%" },
  c3: { width: "30%" },
  step: {
    marginBottom: 5
  },
  stepNum: {
    fontWeight: 600,
    color: C.accent
  },
  footer: {
    position: "absolute",
    left: 42,
    right: 42,
    bottom: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingTop: 6
  },
  footerText: {
    fontSize: 7.5,
    color: C.mute
  }
});

function P({ children, style }) {
  return <Text style={[styles.p, style]}>{children}</Text>;
}

function Bullet({ children }) {
  return (
    <View style={styles.bullet} wrap={false}>
      <Text>• {children}</Text>
    </View>
  );
}

function Footer() {
  return (
    <View style={styles.footer} fixed>
      <Text style={styles.footerText}>ArVa · технический аудит · учебный отчёт</Text>
      <Text
        style={styles.footerText}
        render={({ pageNumber, totalPages }) => `стр. ${pageNumber} из ${totalPages}`}
      />
    </View>
  );
}

function Header() {
  return (
    <View style={styles.header}>
      <Text style={styles.brand}>ARVA</Text>
      <Text style={styles.title}>Технический аудит интернет-магазина ArVa</Text>
      <Text style={styles.meta}>
        Дата аудита: 18 ноября 2026 года · Режим: Read-Only · Повторный аудит не проводился
      </Text>
    </View>
  );
}

function AuditDocument() {
  return (
    <Document
      title="Технический аудит интернет-магазина ArVa"
      author="ARVA"
      subject="Учебный отчёт по техническому аудиту"
      language="ru"
    >
      {/* —— Страница 1 —— */}
      <Page size="A4" style={styles.page}>
        <Header />

        <Text style={styles.h2}>1. Краткий обзор состояния проекта</Text>
        <P>
          ArVa — интернет-витрина авторских украшений с админ-панелью, корзиной, оформлением
          заказа через WhatsApp, ИИ-консультантом и PDF-модулями (каталог, учебная счёт-фактура).
        </P>
        <View style={styles.box}>
          <Text style={{ fontWeight: 600, marginBottom: 4 }}>Архитектура (подтверждено)</Text>
          <Bullet>Frontend: React 19, Vite 6, React Router</Bullet>
          <Bullet>Backend: PowerShell HttpListener (server.ps1), порты 127.0.0.1:8765 / 8780</Bullet>
          <Bullet>БД: SQLite (data/arva.db через arva-db.cs), не PostgreSQL</Bullet>
          <Bullet>Хранение: товары/заказы/клиенты как JSON-документы; медиа часто как data URL</Bullet>
          <Bullet>Секреты: ADMIN_PASSWORD, OPENAI_* в .env (файл в .gitignore)</Bullet>
        </View>
        <P>
          Основные функции работают: каталог, корзина с пересчётом сумм, атомарное сохранение
          заказа с проверкой цены/остатка и идемпотентностью, админка (товары, заказы, клиенты),
          PDF. Есть rate-limit, админ-токены, ErrorBoundary, параметризованный SQL.
        </P>
        <P style={styles.mute}>
          Ограничение контекста: это локальный Windows-магазин, а не облачный production-стек
          «как у крупного интернет-магазина» без доработки инфраструктуры.
        </P>

        <Text style={styles.h2}>2. Итоговый статус готовности</Text>
        <View style={styles.statusBox}>
          <Text style={styles.statusNum}>Статус: 2 — Среднее</Text>
          <Text>
            Базовый бизнес-флоу от витрины до сохранённого заказа и админки функционирует.
            Есть валидация, защита от дублей и типовых ошибок. До статуса 3 не хватает
            публичного деплоя (HTTPS, не только localhost), выноса медиа из SQLite, усиления
            безопасности админки и операционных процедур (бэкапы, мониторинг). Статус 1 не
            ставится: заказы сохраняются, критический контур не сломан.
          </Text>
        </View>

        <Text style={styles.h2}>3. Найденные проблемы</Text>
        <Text style={styles.h3}>3.1. Критические (для публичного интернет-продакшена)</Text>
        <P style={styles.mute}>Ниже — подтверждённые факты архитектуры, блокирующие «открытый» прод без доработок.</P>
        <View style={styles.table}>
          <View style={styles.trHead}>
            <Text style={[styles.th, styles.c1]}>Тип</Text>
            <Text style={[styles.th, styles.c2]}>Проблема</Text>
            <Text style={[styles.th, styles.c3]}>Где</Text>
          </View>
          <View style={styles.tr}>
            <Text style={[styles.td, styles.c1]}>Факт</Text>
            <Text style={[styles.td, styles.c2]}>API слушает только 127.0.0.1 — нет прямого доступа извне</Text>
            <Text style={[styles.td, styles.c3]}>server.ps1</Text>
          </View>
          <View style={styles.tr}>
            <Text style={[styles.td, styles.c1]}>Факт</Text>
            <Text style={[styles.td, styles.c2]}>Стек Windows-only (PowerShell, winsqlite3)</Text>
            <Text style={[styles.td, styles.c3]}>server/, arva-db.cs</Text>
          </View>
          <View style={styles.tr}>
            <Text style={[styles.td, styles.c1]}>Факт</Text>
            <Text style={[styles.td, styles.c2]}>Фото/видео в base64 внутри JSON SQLite — риск масштаба</Text>
            <Text style={[styles.td, styles.c3]}>products JSON / AdminShop</Text>
          </View>
          <View style={[styles.tr, styles.trLast]}>
            <Text style={[styles.td, styles.c1]}>Факт</Text>
            <Text style={[styles.td, styles.c2]}>data/arva.db не в .gitignore (есть только -wal/-shm)</Text>
            <Text style={[styles.td, styles.c3]}>.gitignore</Text>
          </View>
        </View>

        <Footer />
      </Page>

      {/* —— Страница 2 —— */}
      <Page size="A4" style={styles.page}>
        <Header />

        <Text style={styles.h3}>3.2. Средние (подтверждённые недочёты и риски)</Text>
        <Bullet>CORS Access-Control-Allow-Origin: * на API — риск при публичном хосте (факт).</Bullet>
        <Bullet>Админ-токены только в памяти процесса; токен в sessionStorage (факт).</Bullet>
        <Bullet>UI checkout фактически только WhatsApp, сервер умеет и Telegram (факт рассинхрона).</Bullet>
        <Bullet>Серверный PUT полной замены каталога доступен с админ-токеном; клиент блокирует (факт поверхности API).</Bullet>
        <Bullet>PDF «счёт-фактура» с демо-реквизитами — учебный бланк, не ЭСФ (факт назначения).</Bullet>
        <Bullet>Нет HTTPS/healthcheck/мониторинга в репозитории (факт отсутствия).</Bullet>
        <Bullet>ИИ-чат зависит от OPENAI_API_KEY и внешней квоты (факт зависимости).</Bullet>

        <Text style={styles.h3}>3.3. Мелкие</Text>
        <Bullet>Telegram в UI оформления отключён.</Bullet>
        <Bullet>Крупные JS-чанки PDF при сборке (предупреждение Vite).</Bullet>
        <Bullet>Login rate-limit при внутренней ошибке пропускает запрос (edge case в коде).</Bullet>
        <Bullet>Нет e2e-тестов checkout в CI.</Bullet>

        <Text style={styles.h3}>3.4. Разделение: факт / риск / рекомендация</Text>
        <View style={styles.table}>
          <View style={styles.trHead}>
            <Text style={[styles.th, { width: "18%" }]}>Категория</Text>
            <Text style={[styles.th, { width: "82%" }]}>Пример</Text>
          </View>
          <View style={styles.tr}>
            <Text style={[styles.td, { width: "18%" }]}>Факт</Text>
            <Text style={[styles.td, { width: "82%" }]}>
              Заказ пишется атомарно с остатком; есть идемпотентность и сверка цены
            </Text>
          </View>
          <View style={styles.tr}>
            <Text style={[styles.td, { width: "18%" }]}>Риск</Text>
            <Text style={[styles.td, { width: "82%" }]}>
              Рост каталога с base64 приведёт к медленному API и тяжёлой админке
            </Text>
          </View>
          <View style={[styles.tr, styles.trLast]}>
            <Text style={[styles.td, { width: "18%" }]}>Рекомендация</Text>
            <Text style={[styles.td, { width: "82%" }]}>
              HTTPS, узкий CORS, вынос медиа, бэкапы БД, честные названия документов
            </Text>
          </View>
        </View>

        <Text style={styles.h2}>4. Что уже работает (кратко)</Text>
        <Bullet>Витрина и корзина: суммы с актуальных цен, учёт остатка.</Bullet>
        <Bullet>Checkout → POST /api/orders → WhatsApp (сообщение с сервера).</Bullet>
        <Bullet>Админка: пароль, токен 12 ч, заказы/товары/клиенты, PDF.</Bullet>
        <Bullet>SQL через bind-параметры (?1, ?2) — классических SQL-инъекций в запросах не видно.</Bullet>

        <Text style={styles.h2}>5. План исправлений (к уровню 3)</Text>
        <P style={styles.mute}>
          Последовательность для публичного продакшена. Пункты 1–3 критичны для «открытия в интернет»;
          4–7 — для масштаба и сопровождения.
        </P>

        <View style={styles.step} wrap={false}>
          <Text>
            <Text style={styles.stepNum}>Шаг 1. Деплой и доступ. </Text>
            Reverse proxy (nginx/Caddy) + HTTPS; не только 127.0.0.1. Файлы: server.ps1 (bind/префиксы),
            конфиг прокси вне репозитория или рядом. Автозапуск службы, healthcheck.
          </Text>
        </View>
        <View style={styles.step} wrap={false}>
          <Text>
            <Text style={styles.stepNum}>Шаг 2. Защита данных. </Text>
            Добавить data/*.db в .gitignore; регламент бэкапа SQLite (копия arva.db + WAL). Проверить,
            что .env не попадает в VCS.
          </Text>
        </View>
        <View style={styles.step} wrap={false}>
          <Text>
            <Text style={styles.stepNum}>Шаг 3. Усиление защиты API. </Text>
            Сузить CORS (server/lib/http.ps1, products.ps1, chat); ограничить или отключить PUT
            полной замены каталога (products.ps1); усилить админ-сессию (auth.ps1 / useAdminAuth.js).
          </Text>
        </View>

        <Footer />
      </Page>

      {/* —— Страница 3 —— */}
      <Page size="A4" style={styles.page}>
        <Header />

        <View style={styles.step} wrap={false}>
          <Text>
            <Text style={styles.stepNum}>Шаг 4. Медиа. </Text>
            Вынести фото/видео из JSON товара в файловое/object storage; в БД хранить URL.
            Затронуты: AdminShop.jsx (загрузка), modules/catalog, чтение витрины, PDF photos.js.
          </Text>
        </View>
        <View style={styles.step} wrap={false}>
          <Text>
            <Text style={styles.stepNum}>Шаг 5. Бизнес-контур (по необходимости). </Text>
            Онлайн-оплата, адрес доставки, статусы оплаты — расширение модели заказа
            (orders.ps1, CheckoutModal, AdminOrders). Сейчас этого нет — это пробел для
            «крупного» магазина, не поломка текущего WhatsApp-флоу.
          </Text>
        </View>
        <View style={styles.step} wrap={false}>
          <Text>
            <Text style={styles.stepNum}>Шаг 6. Документы. </Text>
            Реальные реквизиты ИП — единый источник sellerProfile.js; в UI честно назвать тип
            документа («счёт на оплату» ≠ ЭСФ). Интеграция ЭСФ — отдельный проект, не кнопка PDF.
          </Text>
        </View>
        <View style={styles.step} wrap={false}>
          <Text>
            <Text style={styles.stepNum}>Шаг 7. Надёжность. </Text>
            Смоук e2e: каталог → корзина → заказ → админка; мониторинг ошибок; инструкция
            обновления dist без потери data/.
          </Text>
        </View>

        <Text style={styles.h2}>6. Ориентиры по файлам</Text>
        <View style={styles.table}>
          <View style={styles.trHead}>
            <Text style={[styles.th, { width: "40%" }]}>Компонент</Text>
            <Text style={[styles.th, { width: "60%" }]}>Путь</Text>
          </View>
          <View style={styles.tr}>
            <Text style={[styles.td, { width: "40%" }]}>Запуск API</Text>
            <Text style={[styles.td, { width: "60%" }]}>server.ps1, server/lib/*</Text>
          </View>
          <View style={styles.tr}>
            <Text style={[styles.td, { width: "40%" }]}>БД</Text>
            <Text style={[styles.td, { width: "60%" }]}>arva-db.cs, data/arva.db</Text>
          </View>
          <View style={styles.tr}>
            <Text style={[styles.td, { width: "40%" }]}>Заказы / checkout</Text>
            <Text style={[styles.td, { width: "60%" }]}>orders.ps1, CheckoutModal.jsx, CartContext.jsx</Text>
          </View>
          <View style={styles.tr}>
            <Text style={[styles.td, { width: "40%" }]}>Админка</Text>
            <Text style={[styles.td, { width: "60%" }]}>AdminPage.jsx, auth.ps1, useAdminAuth.js</Text>
          </View>
          <View style={[styles.tr, styles.trLast]}>
            <Text style={[styles.td, { width: "40%" }]}>Реквизиты PDF</Text>
            <Text style={[styles.td, { width: "60%" }]}>src/modules/pdf/sellerProfile.js</Text>
          </View>
        </View>

        <Text style={styles.h2}>7. Заключение</Text>
        <View style={styles.box}>
          <P>
            Итоговый статус проекта: <Text style={{ fontWeight: 600 }}>2 — средний уровень готовности</Text>:
            основной путь покупки и администрирования работоспособен и продуман для локального
            бутик-сценария. Для публичного продакшена «как у крупного интернет-магазина» требуется
            отдельный этап инфраструктуры, медиа-хранения и усиление защиты — это развитие платформы,
            а не признак «сломанного» текущего магазина.
          </P>
          <P style={{ marginBottom: 0 }}>
            Аудит выполнен 18.11.2026 в режиме Read-Only; данный PDF — учебный отчёт по уже
            полученным результатам, без повторного исследования и без изменений рабочего кода сайта.
          </P>
        </View>

        <Footer />
      </Page>
    </Document>
  );
}

async function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    if (typeof stream.resume === "function") stream.resume();
  });
}

const outFile = path.join(__dirname, "ARVA_Technical_Audit.pdf");
const element = <AuditDocument />;
const stream = await pdf(element).toBuffer();
const buffer = await streamToBuffer(stream);
fs.mkdirSync(__dirname, { recursive: true });
fs.writeFileSync(outFile, buffer);
console.log(JSON.stringify({ outFile, bytes: buffer.length, pagesHint: 3 }, null, 2));
