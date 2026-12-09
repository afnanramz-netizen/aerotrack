import type { Locale } from './locales';

/**
 * The site chrome translated so far: navigation, the top bar, sign-in/up,
 * the theme toggle and the admin panel. Deeper, data-heavy screens (flight
 * details, settings descriptions, error copy) stay English-only for now —
 * add more keys here as they're translated, same shape, no other wiring.
 */
export type TranslationKey =
  | 'nav.map'
  | 'nav.statistics'
  | 'nav.airports'
  | 'nav.saved'
  | 'nav.alerts'
  | 'nav.notifications'
  | 'nav.more'
  | 'nav.settings'
  | 'topbar.searchPlaceholder'
  | 'topbar.signIn'
  | 'userMenu.savedFlights'
  | 'userMenu.settings'
  | 'userMenu.signOut'
  | 'theme.switchToLight'
  | 'theme.switchToDark'
  | 'sound.enable'
  | 'sound.disable'
  | 'auth.loginTitle'
  | 'auth.loginIntro'
  | 'auth.loginSubmit'
  | 'auth.loginBusy'
  | 'auth.signupTitle'
  | 'auth.signupIntro'
  | 'auth.signupSubmit'
  | 'auth.signupBusy'
  | 'auth.emailLabel'
  | 'auth.passwordLabel'
  | 'auth.newToApp'
  | 'auth.createAccountLink'
  | 'auth.alreadyHaveAccount'
  | 'auth.signInLink'
  | 'auth.backToMap'
  | 'admin.title'
  | 'admin.subtitle'
  | 'admin.logOut'
  | 'admin.signingOut'
  | 'language.label';

export type Dictionary = Record<TranslationKey, string>;

const en: Dictionary = {
  'nav.map': 'Map',
  'nav.statistics': 'Statistics',
  'nav.airports': 'Airports',
  'nav.saved': 'Saved',
  'nav.alerts': 'Watch Alerts',
  'nav.notifications': 'Notifications',
  'nav.more': 'More',
  'nav.settings': 'Settings',
  'topbar.searchPlaceholder': 'Search flights, aircraft, airports',
  'topbar.signIn': 'Sign in',
  'userMenu.savedFlights': 'Saved flights',
  'userMenu.settings': 'Settings',
  'userMenu.signOut': 'Sign out',
  'theme.switchToLight': 'Switch to light mode',
  'theme.switchToDark': 'Switch to dark mode',
  'sound.enable': 'Turn on ambient sound',
  'sound.disable': 'Turn off ambient sound',
  'auth.loginTitle': 'Sign in',
  'auth.loginIntro': 'Sign in to save flights and keep your settings across devices.',
  'auth.loginSubmit': 'Sign in',
  'auth.loginBusy': 'Signing in',
  'auth.signupTitle': 'Create an account',
  'auth.signupIntro': 'An account lets you save flights and keep your settings across devices.',
  'auth.signupSubmit': 'Create account',
  'auth.signupBusy': 'Creating account',
  'auth.emailLabel': 'Email',
  'auth.passwordLabel': 'Password',
  'auth.newToApp': 'New to ARCTIC GLASS?',
  'auth.createAccountLink': 'Create an account',
  'auth.alreadyHaveAccount': 'Already have an account?',
  'auth.signInLink': 'Sign in',
  'auth.backToMap': 'Back to the map',
  'admin.title': 'Admin',
  'admin.subtitle': 'Users, activity and system health for ARCTIC GLASS.',
  'admin.logOut': 'Log out',
  'admin.signingOut': 'Signing out',
  'language.label': 'Language',
};

const zh: Dictionary = {
  'nav.map': '地图',
  'nav.statistics': '统计',
  'nav.airports': '机场',
  'nav.saved': '收藏',
  'nav.alerts': '监控提醒',
  'nav.notifications': '通知',
  'nav.more': '更多',
  'nav.settings': '设置',
  'topbar.searchPlaceholder': '搜索航班、航空器、机场',
  'topbar.signIn': '登录',
  'userMenu.savedFlights': '收藏的航班',
  'userMenu.settings': '设置',
  'userMenu.signOut': '退出登录',
  'theme.switchToLight': '切换到浅色模式',
  'theme.switchToDark': '切换到深色模式',
  'sound.enable': '开启环境音效',
  'sound.disable': '关闭环境音效',
  'auth.loginTitle': '登录',
  'auth.loginIntro': '登录以保存航班，并在各设备间同步您的设置。',
  'auth.loginSubmit': '登录',
  'auth.loginBusy': '正在登录',
  'auth.signupTitle': '创建账户',
  'auth.signupIntro': '创建账户即可保存航班，并在各设备间同步您的设置。',
  'auth.signupSubmit': '创建账户',
  'auth.signupBusy': '正在创建账户',
  'auth.emailLabel': '电子邮箱',
  'auth.passwordLabel': '密码',
  'auth.newToApp': '初次使用 ARCTIC GLASS？',
  'auth.createAccountLink': '创建账户',
  'auth.alreadyHaveAccount': '已有账户？',
  'auth.signInLink': '登录',
  'auth.backToMap': '返回地图',
  'admin.title': '管理',
  'admin.subtitle': 'ARCTIC GLASS 的用户、活动与系统状态。',
  'admin.logOut': '退出登录',
  'admin.signingOut': '正在退出',
  'language.label': '语言',
};

const it: Dictionary = {
  'nav.map': 'Mappa',
  'nav.statistics': 'Statistiche',
  'nav.airports': 'Aeroporti',
  'nav.saved': 'Salvati',
  'nav.alerts': 'Avvisi',
  'nav.notifications': 'Notifiche',
  'nav.more': 'Altro',
  'nav.settings': 'Impostazioni',
  'topbar.searchPlaceholder': 'Cerca voli, aeromobili, aeroporti',
  'topbar.signIn': 'Accedi',
  'userMenu.savedFlights': 'Voli salvati',
  'userMenu.settings': 'Impostazioni',
  'userMenu.signOut': 'Esci',
  'theme.switchToLight': 'Passa alla modalità chiara',
  'theme.switchToDark': 'Passa alla modalità scura',
  'sound.enable': 'Attiva il suono ambientale',
  'sound.disable': 'Disattiva il suono ambientale',
  'auth.loginTitle': 'Accedi',
  'auth.loginIntro': 'Accedi per salvare i voli e sincronizzare le impostazioni su tutti i dispositivi.',
  'auth.loginSubmit': 'Accedi',
  'auth.loginBusy': 'Accesso in corso',
  'auth.signupTitle': 'Crea un account',
  'auth.signupIntro': 'Un account ti permette di salvare i voli e sincronizzare le impostazioni su tutti i dispositivi.',
  'auth.signupSubmit': 'Crea account',
  'auth.signupBusy': 'Creazione account in corso',
  'auth.emailLabel': 'Email',
  'auth.passwordLabel': 'Password',
  'auth.newToApp': 'Nuovo su ARCTIC GLASS?',
  'auth.createAccountLink': 'Crea un account',
  'auth.alreadyHaveAccount': 'Hai già un account?',
  'auth.signInLink': 'Accedi',
  'auth.backToMap': 'Torna alla mappa',
  'admin.title': 'Amministrazione',
  'admin.subtitle': 'Utenti, attività e stato del sistema per ARCTIC GLASS.',
  'admin.logOut': 'Esci',
  'admin.signingOut': 'Uscita in corso',
  'language.label': 'Lingua',
};

const fr: Dictionary = {
  'nav.map': 'Carte',
  'nav.statistics': 'Statistiques',
  'nav.airports': 'Aéroports',
  'nav.saved': 'Enregistrés',
  'nav.alerts': 'Alertes de suivi',
  'nav.notifications': 'Notifications',
  'nav.more': 'Plus',
  'nav.settings': 'Paramètres',
  'topbar.searchPlaceholder': 'Rechercher des vols, aéronefs, aéroports',
  'topbar.signIn': 'Se connecter',
  'userMenu.savedFlights': 'Vols enregistrés',
  'userMenu.settings': 'Paramètres',
  'userMenu.signOut': 'Se déconnecter',
  'theme.switchToLight': 'Passer au mode clair',
  'theme.switchToDark': 'Passer au mode sombre',
  'sound.enable': "Activer le son d'ambiance",
  'sound.disable': "Désactiver le son d'ambiance",
  'auth.loginTitle': 'Se connecter',
  'auth.loginIntro': 'Connectez-vous pour enregistrer des vols et synchroniser vos paramètres sur tous vos appareils.',
  'auth.loginSubmit': 'Se connecter',
  'auth.loginBusy': 'Connexion en cours',
  'auth.signupTitle': 'Créer un compte',
  'auth.signupIntro':
    "Un compte vous permet d'enregistrer des vols et de synchroniser vos paramètres sur tous vos appareils.",
  'auth.signupSubmit': 'Créer un compte',
  'auth.signupBusy': 'Création du compte en cours',
  'auth.emailLabel': 'E-mail',
  'auth.passwordLabel': 'Mot de passe',
  'auth.newToApp': 'Nouveau sur ARCTIC GLASS ?',
  'auth.createAccountLink': 'Créer un compte',
  'auth.alreadyHaveAccount': 'Vous avez déjà un compte ?',
  'auth.signInLink': 'Se connecter',
  'auth.backToMap': 'Retour à la carte',
  'admin.title': 'Administration',
  'admin.subtitle': 'Utilisateurs, activité et état du système pour ARCTIC GLASS.',
  'admin.logOut': 'Se déconnecter',
  'admin.signingOut': 'Déconnexion en cours',
  'language.label': 'Langue',
};

const pt: Dictionary = {
  'nav.map': 'Mapa',
  'nav.statistics': 'Estatísticas',
  'nav.airports': 'Aeroportos',
  'nav.saved': 'Salvos',
  'nav.alerts': 'Alertas de monitoramento',
  'nav.notifications': 'Notificações',
  'nav.more': 'Mais',
  'nav.settings': 'Configurações',
  'topbar.searchPlaceholder': 'Pesquisar voos, aeronaves, aeroportos',
  'topbar.signIn': 'Entrar',
  'userMenu.savedFlights': 'Voos salvos',
  'userMenu.settings': 'Configurações',
  'userMenu.signOut': 'Sair',
  'theme.switchToLight': 'Mudar para o modo claro',
  'theme.switchToDark': 'Mudar para o modo escuro',
  'sound.enable': 'Ativar som ambiente',
  'sound.disable': 'Desativar som ambiente',
  'auth.loginTitle': 'Entrar',
  'auth.loginIntro': 'Entre para salvar voos e manter suas configurações em todos os dispositivos.',
  'auth.loginSubmit': 'Entrar',
  'auth.loginBusy': 'Entrando',
  'auth.signupTitle': 'Criar uma conta',
  'auth.signupIntro': 'Uma conta permite salvar voos e manter suas configurações em todos os dispositivos.',
  'auth.signupSubmit': 'Criar conta',
  'auth.signupBusy': 'Criando conta',
  'auth.emailLabel': 'E-mail',
  'auth.passwordLabel': 'Senha',
  'auth.newToApp': 'Novo no ARCTIC GLASS?',
  'auth.createAccountLink': 'Criar uma conta',
  'auth.alreadyHaveAccount': 'Já tem uma conta?',
  'auth.signInLink': 'Entrar',
  'auth.backToMap': 'Voltar ao mapa',
  'admin.title': 'Administração',
  'admin.subtitle': 'Usuários, atividade e integridade do sistema do ARCTIC GLASS.',
  'admin.logOut': 'Sair',
  'admin.signingOut': 'Saindo',
  'language.label': 'Idioma',
};

const nl: Dictionary = {
  'nav.map': 'Kaart',
  'nav.statistics': 'Statistieken',
  'nav.airports': 'Luchthavens',
  'nav.saved': 'Opgeslagen',
  'nav.alerts': 'Volgmeldingen',
  'nav.notifications': 'Meldingen',
  'nav.more': 'Meer',
  'nav.settings': 'Instellingen',
  'topbar.searchPlaceholder': 'Zoek vluchten, vliegtuigen, luchthavens',
  'topbar.signIn': 'Inloggen',
  'userMenu.savedFlights': 'Opgeslagen vluchten',
  'userMenu.settings': 'Instellingen',
  'userMenu.signOut': 'Uitloggen',
  'theme.switchToLight': 'Overschakelen naar lichte modus',
  'theme.switchToDark': 'Overschakelen naar donkere modus',
  'sound.enable': 'Omgevingsgeluid inschakelen',
  'sound.disable': 'Omgevingsgeluid uitschakelen',
  'auth.loginTitle': 'Inloggen',
  'auth.loginIntro': "Log in om vluchten op te slaan en je instellingen op al je apparaten te bewaren.",
  'auth.loginSubmit': 'Inloggen',
  'auth.loginBusy': 'Bezig met inloggen',
  'auth.signupTitle': 'Account aanmaken',
  'auth.signupIntro': 'Met een account kun je vluchten opslaan en je instellingen op al je apparaten bewaren.',
  'auth.signupSubmit': 'Account aanmaken',
  'auth.signupBusy': 'Account wordt aangemaakt',
  'auth.emailLabel': 'E-mail',
  'auth.passwordLabel': 'Wachtwoord',
  'auth.newToApp': 'Nieuw bij ARCTIC GLASS?',
  'auth.createAccountLink': 'Account aanmaken',
  'auth.alreadyHaveAccount': 'Heb je al een account?',
  'auth.signInLink': 'Inloggen',
  'auth.backToMap': 'Terug naar de kaart',
  'admin.title': 'Beheer',
  'admin.subtitle': 'Gebruikers, activiteit en systeemstatus voor ARCTIC GLASS.',
  'admin.logOut': 'Uitloggen',
  'admin.signingOut': 'Bezig met uitloggen',
  'language.label': 'Taal',
};

const ru: Dictionary = {
  'nav.map': 'Карта',
  'nav.statistics': 'Статистика',
  'nav.airports': 'Аэропорты',
  'nav.saved': 'Избранное',
  'nav.alerts': 'Оповещения',
  'nav.notifications': 'Уведомления',
  'nav.more': 'Ещё',
  'nav.settings': 'Настройки',
  'topbar.searchPlaceholder': 'Поиск рейсов, самолётов, аэропортов',
  'topbar.signIn': 'Войти',
  'userMenu.savedFlights': 'Сохранённые рейсы',
  'userMenu.settings': 'Настройки',
  'userMenu.signOut': 'Выйти',
  'theme.switchToLight': 'Переключить на светлую тему',
  'theme.switchToDark': 'Переключить на тёмную тему',
  'sound.enable': 'Включить фоновый звук',
  'sound.disable': 'Выключить фоновый звук',
  'auth.loginTitle': 'Вход',
  'auth.loginIntro': 'Войдите, чтобы сохранять рейсы и синхронизировать настройки на всех устройствах.',
  'auth.loginSubmit': 'Войти',
  'auth.loginBusy': 'Выполняется вход',
  'auth.signupTitle': 'Создать аккаунт',
  'auth.signupIntro': 'Аккаунт позволяет сохранять рейсы и синхронизировать настройки на всех устройствах.',
  'auth.signupSubmit': 'Создать аккаунт',
  'auth.signupBusy': 'Создание аккаунта',
  'auth.emailLabel': 'Эл. почта',
  'auth.passwordLabel': 'Пароль',
  'auth.newToApp': 'Впервые в ARCTIC GLASS?',
  'auth.createAccountLink': 'Создать аккаунт',
  'auth.alreadyHaveAccount': 'Уже есть аккаунт?',
  'auth.signInLink': 'Войти',
  'auth.backToMap': 'Назад к карте',
  'admin.title': 'Админ-панель',
  'admin.subtitle': 'Пользователи, активность и состояние системы ARCTIC GLASS.',
  'admin.logOut': 'Выйти',
  'admin.signingOut': 'Выполняется выход',
  'language.label': 'Язык',
};

export const DICTIONARIES: Record<Locale, Dictionary> = { en, zh, it, fr, pt, nl, ru };
