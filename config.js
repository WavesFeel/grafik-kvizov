// Настройки сайта. После создания базы в Supabase вставь сюда два значения
// из Project Settings → API (см. ИНСТРУКЦИЯ.md). Пока поля пустые, сайт работает
// в демо-режиме: всё хранится только в этом браузере.
window.APP_CONFIG = {
  SUPABASE_URL: "https://mliwdckrkvkqiyitcpuh.supabase.co",        // например "https://abcdxyz.supabase.co"
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1saXdkY2tya3ZrcWl5aXRjcHVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3MTQwNzksImV4cCI6MjExMzI5MDA3OX0.qs3CKUmFUkooIApE_vD2aASOwTiYJzq_Kh_hyEmyMMo",   // длинный ключ "anon public"

  // Логин админа "admin" превращается в почту admin@<этот домен>.
  // Такую почту и создаёшь в Supabase → Authentication → Users.
  ADMIN_LOGIN_DOMAIN: "example.com",

  // Сколько людей нужно на одну игру (по умолчанию; админ может поменять у конкретной игры)
  NEED_PHOTO: 1,
  NEED_HELPER: 2,

  TITLE: "График квизов",
};
