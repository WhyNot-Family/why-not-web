// Public config. The Client ID is not a secret.
window.WHYNOT = {
  clientId: "439448869155-gverdq3fc411mra5hvaffkjqsjvvd78c.apps.googleusercontent.com",
  scope: "https://www.googleapis.com/auth/drive",
  healthFile: "why-not-health.json", // «Здоровье» (health/): общий файл семьи, у каждого профиля свой раздел
  files: { tasks: "why-not-tasks.json", family: "why-not-family-tasks.json", payments: "why-not-payments.json", cards: "why-not-cards.json", mycards: "why-not-my-cards.json" }, // mycards — мои карты (личный файл)
  rememberDays: 7,
};
