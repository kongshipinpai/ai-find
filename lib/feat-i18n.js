// 功能特性四语对照表：英文特性 → [韩, 日, 法, 俄]
// 由 tools 知识库的英文特性逐条对应，makeDoc 生成详情时按语种替换。
'use strict';
const RAW = `
AES encryption|AES 암호화|AES暗号化|Chiffrement AES|Шифрование AES
AI task automation|AI 작업 자동화|AIタスク自動化|Automatisation des tâches IA|Автоматизация задач ИИ
API and performance testing|API 및 성능 테스트|API・パフォーマンステスト|Tests API et performance|Тестирование API и производительности
API doc generation|API 문서 생성|APIドキュメント生成|Génération de documentation API|Генерация документации API
API integration|API 연동|API連携|Intégration API|Интеграция API
API testing|API 테스트|APIテスト|Test API|Тестирование API
ASP.NET web framework|ASP.NET 웹 프레임워크|ASP.NETウェブフレームワーク|Framework web ASP.NET|Веб-фреймворк ASP.NET
Access logs|접근 로그|アクセスログ|Journaux d'accès|Журналы доступа
Animation rigging|애니메이션 리깅|アニメーションリギング|Rigging d'animation|Риггинг анимации
App packaging|앱 패키징|アプリパッケージング|Empaquetage d'applications|Упаковка приложений
Assertions|어설션|アサーション|Assertions|Утверждения
Assertions and reports|어설션 및 보고서|アサーションとレポート|Assertions et rapports|Утверждения и отчёты
Asset and scene editing|에셋 및 장면 편집|アセット・シーン編集|Édition d'assets et de scènes|Редактирование ресурсов и сцен
Asset pipeline|에셋 파이프라인|アセットパイプライン|Pipeline d'assets|Конвейер ресурсов
Auto updates|자동 업데이트|自動更新|Mises à jour automatiques|Автообновление
Auto-fill login|로그인 자동 완성|ログイン自動入力|Remplissage automatique du login|Автозаполнение входа
Automated builds|자동 빌드|自動ビルド|Builds automatisés|Автоматическая сборка
Automated cases|자동화된 테스트 케이스|自動化テストケース|Cas de test automatisés|Автоматизированные тесты
Automated test scripts|자동 테스트 스크립트|自動テストスクリプト|Scripts de test automatisés|Автоматические тестовые скрипты
Automation scripts|자동화 스크립트|自動化スクリプト|Scripts d'automatisation|Скрипты автоматизации
Automation workflows|자동화 워크플로|自動化ワークフロー|Flux de travail automatisés|Автоматические рабочие процессы
Azure and test tooling|Azure 및 테스트 도구|Azure・テストツール|Outils Azure et de test|Инструменты Azure и тестирования
Backlinks and knowledge graph|백링크 및 지식 그래프|バックリンク・ナレッジグラフ|Liens rétrogrades et graphe de connaissances|Обратные ссылки и граф знаний
Backup and migration|백업 및 마이그레이션|バックアップ・移行|Sauvegarde et migration|Резервное копирование и миграция
Batch downloads|일괄 다운로드|一括ダウンロード|Téléchargements par lots|Пакетная загрузка
Batch processing|배치 처리|バッチ処理|Traitement par lots|Пакетная обработка
Batch queue processing|배치 큐 처리|バッチキュー処理|Traitement en file d'attente|Обработка очереди заданий
Batch resize and rename|일괄 크기 조정 및 이름 변경|一括リサイズ・リネーム|Redimensionnement et renommage par lots|Пакетное изменение размера и имён
Bookmark sync|북마크 동기화|ブックマーク同期|Synchronisation des favoris|Синхронизация закладок
Branching and merging|브랜치 생성 및 병합|ブランチ作成・マージ|Création de branches et fusion|Создание ветвей и слияние
Build and publish|빌드 및 게시|ビルド・公開|Compilation et publication|Сборка и публикация
Build automation|빌드 자동화|ビルド自動化|Automatisation du build|Автоматизация сборки
Build optimization|빌드 최적화|ビルド最適化|Optimisation du build|Оптимизация сборки
Built-in debugger and test runner|내장 디버거 및 테스트 러너|内蔵デバッガ・テストランナー|Débogueur et lanceur de tests intégrés|Встроенный отладчик и тест-раннер
Built-in file diff|내장 파일 비교|内蔵ファイル差分|Comparaison de fichiers intégrée|Встроенное сравнение файлов
Built-in goroutines|내장 고루틴|内蔵ゴルーチン|Goroutines intégrées|Встроенные горутины
Built-in terminal and debugger|내장 터미널 및 디버거|内蔵ターミナル・デバッガー|Terminal et débogueur intégrés|Встроенный терминал и отладчик
CI/CD|CI/CD|CI/CD|CI/CD|CI/CD
Cargo package manager|Cargo 패키지 관리자|Cargoパッケージマネージャー|Gestionnaire de paquets Cargo|Менеджер пакетов Cargo
Casting and picture-in-picture|화면 캐스팅 및 PIP|キャスト・ピクチャインピクチャ|Casting et picture-in-picture|Трансляция и картинка в картинке
Chart drawing|차트 그리기|チャート描画|Création de graphiques|Построение графиков
Chat-based code edits|대화형 코드 수정|対話型コード編集|Modification de code par chat|Изменение кода через чат
Code autocompletion|코드 자동 완성|コード自動補完|Autocomplétion de code|Автодополнение кода
Code editing and debugging|코드 편집 및 디버깅|コード編集・デバッグ|Édition et débogage de code|Редактирование и отладка кода
Code explanation|코드 설명|コード解説|Explication du code|Объяснение кода
Commit history tracing|커밋 이력 추적|コミット履歴追跡|Suivi de l'historique des commits|Отслеживание истории коммитов
Community maintained|커뮤니티 유지 관리|コミュニティ保守|Maintenu par la communauté|Поддерживается сообществом
Compile-time error checks|컴파일 타임 오류 검사|コンパイル時エラー検査|Vérification des erreurs à la compilation|Проверка ошибок при компиляции
Component-based development|컴포넌트 기반 개발|コンポーネント指向開発|Développement basé sur composants|Компонентная разработка
Components and templates|컴포넌트 및 템플릿|コンポーネント・テンプレート|Composants et modèles|Компоненты и шаблоны
Composer dependency management|Composer 의존성 관리|Composer依存関係管理|Gestion des dépendances Composer|Управление зависимостями Composer
Concise elegant syntax|간결하고 우아한 문법|簡潔で優雅な構文|Syntaxe concise et élégante|Краткий элегантный синтаксис
Configuration management|구성 관리|構成管理|Gestion de la configuration|Управление конфигурацией
Connection management|연결 관리|接続管理|Gestion des connexions|Управление соединениями
Consistent cross-platform keymaps|플랫폼 간 일관된 단축키|クロスプラットフォーム共通キーマップ|Raccourcis cohérents multiplateformes|Единые клавиши на всех платформах
Container image builds|컨테이너 이미지 빌드|コンテナイメージビルド|Construction d'images conteneur|Сборка образов контейнеров
Container orchestration|컨테이너 오케스트레이션|コンテナオーケストレーション|Orchestration de conteneurs|Оркестрация контейнеров
Context and session management|컨텍스트 및 세션 관리|コンテキスト・セッション管理|Gestion du contexte et des sessions|Управление контекстом и сессиями
Continuous integration|지속적 통합|継続的インテグレーション|Intégration continue|Непрерывная интеграция
Continuously updated links|지속적으로 업데이트되는 링크|継続的に更新されるリンク|Liens régulièrement mis à jour|Постоянно обновляемые ссылки
Courses and exercises|강좌 및 연습 문제|講座・練習問題|Cours et exercices|Курсы и упражнения
Cross compilation|크로스 컴파일|クロスコンパイル|Compilation croisée|Кросскомпиляция
Cross-compilation|크로스 컴파일|クロスコンパイル|Compilation croisée|Кросскомпиляция
Cross-language runtime|크로스 언어 런타임|クロス言語ランタイム|Exécution multi-langage|Многоязыковая среда выполнения
Cross-platform UI building|크로스 플랫폼 UI 구축|クロスプラットフォームUI構築|Création d'interfaces multiplateformes|Кроссплатформенный UI
Cross-platform development|크로스 플랫폼 개발|クロスプラットフォーム開発|Développement multiplateforme|Кроссплатформенная разработка
Cross-platform runtime|크로스 플랫폼 런타임|クロスプラットフォームランタイム|Exécution multiplateforme|Кроссплатформенная среда
Curated resource categories|엄선된 리소스 분류|厳選されたリソース分類|Catégories de ressources sélectionnées|Подборка категорий ресурсов
Data browsing and editing|데이터 탐색 및 편집|データ閲覧・編集|Navigation et édition des données|Просмотр и редактирование данных
Data cleaning|데이터 정제|データクレンジング|Nettoyage des données|Очистка данных
Data collection|데이터 수집|データ収集|Collecte de données|Сбор данных
Data preprocessing|데이터 전처리|データ前処理|Prétraitement des données|Предварительная обработка данных
Database integration|데이터베이스 연동|データベース連携|Intégration des bases de données|Интеграция с базами данных
Debug and preview|디버그 및 미리보기|デバッグ・プレビュー|Débogage et aperçu|Отладка и предпросмотр
Debug support|디버그 지원|デバッグサポート|Prise en charge du débogage|Поддержка отладки
Debug symbol support|디버그 기호 지원|デバッグシンボル対応|Prise en charge des symboles de débogage|Поддержка отладочных символов
Deep Visual Studio integration|Visual Studio 심층 통합|Visual Studio深い連携|Intégration approfondie de Visual Studio|Глубокая интеграция с Visual Studio
Dependency management|의존성 관리|依存関係管理|Gestion des dépendances|Управление зависимостями
Developer tools|개발자 도구|開発者ツール|Outils de développement|Инструменты разработчика
Device connectivity|장치 연결|デバイス接続|Connectivité des appareils|Подключение устройств
Disk space recovery|디스크 공간 확보|ディスク領域の回復|Récupération d'espace disque|Освобождение места на диске
Disk usage treemap|디스크 사용량 트리맵|ディスク使用量ツリーマップ|Carte de chaleur d'utilisation du disque|Карта использования диска
Distributed repositories|분산 저장소|分散リポジトリ|Dépôts distribués|Распределённые репозитории
Distributed search|분산 검색|分散検索|Recherche distribuée|Распределённый поиск
Document collaboration|문서 협업|ドキュメント共同編集|Collaboration sur documents|Совместная работа над документами
Documents spreadsheets slides|문서・스프레드시트・프레젠테이션|文書・表計算・スライド|Documents, tableurs et diaporamas|Документы, таблицы и презентации
Duplicate finder|중복 파일 찾기|重複ファイル検索|Recherche de doublons|Поиск дубликатов
Duplicate scanning|중복 스캔|重複スキャン|Analyse des doublons|Сканирование дубликатов
EXIF metadata|EXIF 메타데이터|EXIFメタデータ|Métadonnées EXIF|Метаданные EXIF
Editing and effects|편집 및 효과|編集・エフェクト|Montage et effets|Монтаж и эффекты
Effects and EQ|효과 및 이퀄라이저|エフェクト・EQ|Effets et égaliseur|Эффекты и эквалайзер
Emulator debugging|에뮬레이터 디버깅|エミュレータデバッグ|Débogage de l'émulateur|Отладка эмулятора
Encrypted tunnels|암호화 터널|暗号化トンネル|Tunnels chiffrés|Шифрованные туннели
Encrypted vault|암호화 금고|暗号化ボルト|Coffre-fort chiffré|Зашифрованное хранилище
Enterprise framework support|엔터프라이즈 프레임워크 지원|エンタープライズフレームワーク対応|Prise en charge des frameworks d'entreprise|Поддержка корпоративных фреймворков
Environment variables|환경 변수|環境変数|Variables d'environnement|Переменные среды
Equalizer|이퀄라이저|イコライザー|Égaliseur|Эквалайзер
Export and sharing|내보내기 및 공유|エクスポート・共有|Export et partage|Экспорт и общий доступ
Export optimization|내보내기 최적화|エクスポート最適化|Optimisation de l'export|Оптимизация экспорта
Extension ecosystem|확장 프로그램 생태계|拡張機能エコシステム|Écosystème d'extensions|Экосистема расширений
External subtitles|외부 자막|外部字幕|Sous-titres externes|Внешние субтитры
Fast compilation|빠른 컴파일|高速コンパイル|Compilation rapide|Быстрая компиляция
Fast deployment|빠른 배포|高速デプロイ|Déploiement rapide|Быстрое развёртывание
Fast lightweight startup|빠른 경량 시작|高速・軽量起動|Démarrage rapide et léger|Быстрый лёгкий запуск
Fast preview|빠른 미리보기|高速プレビュー|Aperçu rapide|Быстрый предпросмотр
Fast startup and low footprint|빠른 시작과 낮은 리소스 사용|高速起動・低リソース|Démarrage rapide et faible empreinte|Быстрый запуск и малый расход ресурсов
Feature engineering|특성 공학|特徴量エンジニアリング|Ingénierie des fonctionnalités|Конструирование признаков
File transfer|파일 전송|ファイル転送|Transfert de fichiers|Передача файлов
Filters and color grading|필터 및 색보정|フィルター・カラーグレーディング|Filtres et étalonnage des couleurs|Фильтры и цветокоррекция
Filters and transitions|필터 및 전환 효과|フィルター・トランジション|Filtres et transitions|Фильтры и переходы
Firmware flashing|펌웨어 플래싱|ファームウェア書き込み|Flashage du micrologiciel|Прошивка микропрограммы
Fonts and themes|글꼴 및 테마|フォント・テーマ|Polices et thèmes|Шрифты и темы
Format conversion|형식 변환|フォーマット変換|Conversion de format|Преобразование формата
Formatted response viewer|형식화된 응답 뷰어|整形されたレスポンスビューア|Visualiseur de réponses formatées|Просмотр форматированных ответов
Framework-aware project wizards|프레임워크 인식 프로젝트 마법사|フレームワーク対応プロジェクトウィザード|Assistants de projet adaptés aux frameworks|Мастера проектов с учётом фреймворков
Frameworks such as Laravel|Laravel 등의 프레임워크|Laravelなどのフレームワーク|Frameworks tels que Laravel|Фреймворки вроде Laravel
Frontend framework support|프론트엔드 프레임워크 지원|フロントエンドフレームワーク対応|Prise en charge des frameworks frontend|Поддержка фронтенд-фреймворков
Full C++/.NET debugging|C++/.NET 전체 디버깅|C++/.NET フルデバッグ|Débogage complet C++/.NET|Полная отладка C++/.NET
Full-text search|전문 검색|全文検索|Recherche plein texte|Полнотекстовый поиск
GC and tuning|가비지 컬렉션 및 튜닝|GC・チューニング|GC et réglage|Сборка мусора и настройка
GPU-accelerated inference|GPU 가속 추론|GPU加速推論|Inférence accélérée par GPU|Вывод с ускорением GPU
Game engine|게임 엔진|ゲームエンジン|Moteur de jeu|Игровой движок
Gem package manager|Gem 패키지 관리자|Gemパッケージマネージャー|Gestionnaire de paquets Gem|Менеджер пакетов Gem
Getting-started paths|시작 가이드 경로|入門ロードマップ|Parcours de démarrage|Пути начала работы
Group channels|그룹 채널|グループチャンネル|Canaux de groupe|Групповые каналы
HTTP request builder|HTTP 요청 생성기|HTTPリクエストビルダー|Constructeur de requêtes HTTP|Конструктор HTTP-запросов
HTTPS certificates|HTTPS 인증서|HTTPS証明書|Certificats HTTPS|Сертификаты HTTPS
Hardware acceleration|하드웨어 가속|ハードウェアアクセラレーション|Accélération matérielle|Аппаратное ускорение
Hardware communication|하드웨어 통신|ハードウェア通信|Communication matérielle|Связь с оборудованием
Hardware info detection|하드웨어 정보 감지|ハードウェア情報検出|Détection des informations matérielles|Определение параметров оборудования
Hardware isolation|하드웨어 격리|ハードウェア分離|Isolation matérielle|Аппаратная изоляция
Hardware-accelerated encoding|하드웨어 가속 인코딩|ハードウェア加速エンコード|Encodage accéléré par matériel|Аппаратно-ускоренное кодирование
High compression ratio|높은 압축률|高圧縮率|Taux de compression élevé|Высокая степень сжатия
High-performance JIT|고성능 JIT|高性能JIT|JIT haute performance|Высокопроизводительный JIT
High-performance systems programming|고성능 시스템 프로그래밍|高性能システムプログラミング|Programmation système haute performance|Высокопроизводительное системное программирование
Highlighting|강조 표시|ハイライト|Mise en évidence|Подсветка
Hot reload development|핫 리로드 개발|ホットリロード開発|Développement avec rechargement à chaud|Разработка с горячей перезагрузкой
Hotkey customization|단축키 사용자 지정|ホットキーカスタマイズ|Personnalisation des raccourcis|Настройка горячих клавиш
Image editing|이미지 편집|画像編集|Édition d'images|Редактирование изображений
Import and export|가져오기 및 내보내기|インポート・エクスポート|Import et export|Импорт и экспорт
Index building|인덱스 구축|インデックス構築|Construction d'index|Построение индекса
Index updates|인덱스 업데이트|インデックス更新|Mise à jour de l'index|Обновление индекса
Installer creation|설치 프로그램 제작|インストーラー作成|Création d'installateurs|Создание установщиков
Instant filename search|즉시 파일명 검색|即時ファイル名検索|Recherche instantanée de fichiers|Мгновенный поиск файлов
Integrated Git version control|Git 버전 관리 통합|Gitバージョン管理統合|Contrôle de versions Git intégré|Интегрированный контроль версий Git
Interactive REPL|대화형 REPL|対話型REPL|REPL interactif|Интерактивный REPL
Interactive dashboards|대화형 대시보드|インタラクティブダッシュボード|Tableaux de bord interactifs|Интерактивные панели
Interactive learning|대화형 학습|インタラクティブ学習|Apprentissage interactif|Интерактивное обучение
Interpreter and package manager|인터프리터 및 패키지 관리자|インタプリタ・パッケージマネージャー|Interpréteur et gestionnaire de paquets|Интерпретатор и менеджер пакетов
Inverted index|역 인덱스|転置インデックス|Index inversé|Инвертированный индекс
Junk file cleanup|불필요한 파일 정리|ジャンクファイル清理|Nettoyage des fichiers indésirables|Очистка мусорных файлов
Keyboard-driven editing|키보드 중심 편집|キーボード中心の編集|Édition pilotée par le clavier|Редактирование с клавиатуры
LAN networking|근거리 통신망 구성|LANネットワーク構築|Réseau local|Локальная сеть
Large extension marketplace|대규모 확장 프로그램 마켓|大規模拡張機能マーケット|Vaste marché d'extensions|Большой магазин расширений
Large file locator|대용량 파일 찾기|大容量ファイル検出|Localisation des gros fichiers|Поиск больших файлов
Layers and masks|레이어 및 마스크|レイヤー・マスク|Calques et masques|Слои и маски
Level editor|레벨 에디터|レベルエディター|Éditeur de niveaux|Редактор уровней
Lighting and rendering|조명 및 렌더링|照明・レンダリング|Éclairage et rendu|Освещение и рендеринг
Live Markdown preview|Markdown 실시간 미리보기|Markdownライブプレビュー|Aperçu Markdown en direct|Предпросмотр Markdown в реальном времени
Live debugging|실시간 디버깅|ライブデバッグ|Débogage en direct|Отладка в реальном времени
Live streaming to platforms|플랫폼 실시간 스트리밍|プラットフォームへのライブ配信|Diffusion en direct sur les plateformes|Прямая трансляция на платформы
Load balancing|로드 밸런싱|ロードバランシング|Répartition de charge|Балансировка нагрузки
Local cluster simulation|로컬 클러스터 시뮬레이션|ローカルクラスターシミュレーション|Simulation de cluster local|Локальная симуляция кластера
Local or cloud LLM calls|로컬 또는 클라우드 LLM 호출|ローカルまたはクラウドLLM呼び出し|Appels LLM locaux ou cloud|Локальные или облачные вызовы LLM
Local recording|로컬 녹화|ローカル録画|Enregistrement local|Локальная запись
Local-first storage|로컬 우선 저장|ローカルファースト保存|Stockage local prioritaire|Хранение с приоритетом локального
Low resource usage|낮은 리소스 사용|低リソース使用|Faible consommation de ressources|Низкое потребление ресурсов
Lyrics display|가사 표시|歌詞表示|Affichage des paroles|Отображение текстов песен
MIDI editing|MIDI 편집|MIDI編集|Édition MIDI|Редактирование MIDI
Macro recording and batch replace|매크로 녹화 및 일괄 치환|マクロ記録・一括置換|Enregistrement de macros et remplacement par lots|Запись макросов и пакетная замена
Macros and scripting|매크로 및 스크립팅|マクロ・スクリプト|Macros et scripts|Макросы и сценарии
Malicious URL blocking|악성 URL 차단|悪意あるURLブロック|Blocage des URL malveillantes|Блокировка вредоносных URL
Markdown to static pages|Markdown을 정적 페이지로 변환|Markdownから静的ページへ|Markdown vers pages statiques|Преобразование Markdown в статические страницы
Materials and textures|재질 및 텍스처|マテリアル・テクスチャ|Matériaux et textures|Материалы и текстуры
Maven/Gradle builds|Maven/Gradle 빌드|Maven/Gradleビルド|Builds Maven/Gradle|Сборка Maven/Gradle
Memory safety without GC|GC 없는 메모리 안전성|GCなしのメモリ安全性|Sécurité mémoire sans GC|Безопасность памяти без GC
Metaprogramming|메타프로그래밍|メタプログラミング|Métaprogrammation|Метапрограммирование
Mind-map layouts|마인드맵 레이아웃|マインドマップレイアウト|Dispositions de cartes mentales|Разметка ментальных карт
Minimal resource usage|최소 리소스 사용|最小リソース使用|Utilisation minimale des ressources|Минимальное использование ресурсов
Model calls and orchestration|모델 호출 및 오케스트레이션|モデル呼び出し・オーケストレーション|Appels de modèles et orchestration|Вызовы моделей и оркестрация
Model download and management|모델 다운로드 및 관리|モデルダウンロード・管理|Téléchargement et gestion des modèles|Загрузка и управление моделями
Model export|모델 내보내기|モデルエクスポート|Export de modèles|Экспорт моделей
Model parameter tuning|모델 파라미터 조정|モデルパラメータ調整|Réglage des paramètres du modèle|Настройка параметров модели
Model training and evaluation|모델 학습 및 평가|モデル学習・評価|Entraînement et évaluation des modèles|Обучение и оценка моделей
Monitoring and alerts|모니터링 및 알림|モニタリング・アラート|Surveillance et alertes|Мониторинг и оповещения
Multi-cursor editing|멀티 커서 편집|マルチカーソル編集|Édition multicurseur|Многострочное редактирование
Multi-device sync|다중 기기 동기화|マルチデバイス同期|Synchronisation multi-appareils|Синхронизация между устройствами
Multi-format conversion|다양한 형식 변환|複数形式変換|Conversion multi-formats|Преобразование нескольких форматов
Multi-format decoding|다양한 형식 디코딩|複数形式デコード|Décodage multi-formats|Декодирование нескольких форматов
Multi-format export|다양한 형식 내보내기|複数形式エクスポート|Export multi-formats|Экспорт в несколько форматов
Multi-format playback|다양한 형식 재생|複数形式再生|Lecture multi-formats|Воспроизведение нескольких форматов
Multi-language support|다국어 지원|多言語対応|Prise en charge multilingue|Многоязычная поддержка
Multi-node switching|다중 노드 전환|マルチノード切替|Changement de nœuds|Переключение узлов
Multi-site parsing|다양한 사이트 분석|複数サイト解析|Analyse multi-sites|Разбор нескольких сайтов
Multi-tab editing|멀티 탭 편집|マルチタブ編集|Édition multi-onglets|Редактирование во вкладках
Multi-threaded downloads|멀티스레드 다운로드|マルチスレッドダウンロード|Téléchargements multithread|Многопоточная загрузка
Multiple DB connections|여러 DB 연결|複数DB接続|Connexions à plusieurs bases|Подключение к нескольким БД
Multiple database connections|여러 데이터베이스 연결|複数データベース接続|Connexions à plusieurs bases de données|Подключение к нескольким БД
Multiple formats|다양한 형식 지원|複数形式対応|Formats multiples|Несколько форматов
Multiple guest OS|여러 게스트 OS|複数ゲストOS|Systèmes invités multiples|Несколько гостевых ОС
Multiple scenes|여러 장면|複数シーン|Scènes multiples|Несколько сцен
Multitrack editing|멀티트랙 편집|マルチトラック編集|Édition multipiste|Многодорожная запись
Non-blocking I/O runtime|논블로킹 I/O 런타임|非ブロッキングI/Oランタイム|Exécution E/S non bloquante|Неблокирующий I/O
NuGet package management|NuGet 패키지 관리|NuGetパッケージ管理|Gestion des paquets NuGet|Управление пакетами NuGet
Office format compatibility|Office 형식 호환|Office形式互換|Compatibilité des formats Office|Совместимость с форматами Office
Offline capable|오프라인 사용 가능|オフライン対応|Utilisable hors ligne|Работа без сети
Offline materials|오프라인 자료|オフライン教材|Supports hors ligne|Офлайн-материалы
On-chain data query|온체인 데이터 조회|オンチェーンデータ照会|Requête de données on-chain|Запрос данных блокчейна
One language for client and server|클라이언트와 서버에 동일한 언어|クライアントとサーバーで同一言語|Une seule langue pour client et serveur|Один язык для клиента и сервера
One-click deploy|원클릭 배포|ワンクリックデプロイ|Déploiement en un clic|Развёртывание в один клик
OpenAI-compatible API|OpenAI 호환 API|OpenAI互換API|API compatible OpenAI|API, совместимый с OpenAI
Orchestration and deployment|오케스트레이션 및 배포|オーケストレーション・デプロイ|Orchestration et déploiement|Оркестрация и развёртывание
PDF export|PDF 내보내기|PDFエクスポート|Export PDF|Экспорт PDF
Packet analysis|패킷 분석|パケット解析|Analyse des paquets|Анализ пакетов
Path planning|경로 계획|経路計画|Planification de trajectoire|Планирование маршрута
Performance profiler|성능 프로파일러|パフォーマンスプロファイラー|Profileur de performances|Профилировщик производительности
Permission and compliance checks|권한 및 규정 준수 검사|権限・コンプライアンスチェック|Vérifications des permissions et conformité|Проверка прав и соответствия
Playlist management|재생목록 관리|プレイリスト管理|Gestion des listes de lecture|Управление плейлистами
Playlists|재생목록|プレイリスト|Listes de lecture|Плейлисты
Plugin extensions|플러그인 확장|プラグイン拡張|Extensions par plugins|Расширения плагинов
Plugins and templates|플러그인 및 템플릿|プラグイン・テンプレート|Plugins et modèles|Плагины и шаблоны
Polygon modeling|폴리곤 모델링|ポリゴンモデリング|Modélisation polygonale|Полигональное моделирование
Privacy and ad blocking|개인정보 및 광고 차단|プライバシー・広告ブロック|Confidentialité et blocage des publicités|Конфиденциальность и блокировка рекламы
Privacy protection|개인정보 보호|プライバシー保護|Protection de la vie privée|Защита конфиденциальности
Privacy trace removal|개인정보 흔적 제거|プライバシー痕跡削除|Suppression des traces de confidentialité|Удаление следов активности
Process management|프로세스 관리|プロセス管理|Gestion des processus|Управление процессами
Production builds|프로덕션 빌드|本番ビルド|Builds de production|Производственные сборки
Progress tracking|진행 상황 추적|進捗追跡|Suivi de la progression|Отслеживание прогресса
Prompt management|프롬프트 관리|プロンプト管理|Gestion des prompts|Управление запросами
Protocol analysis|프로토콜 분석|プロトコル解析|Analyse des protocoles|Анализ протоколов
Proxy and forwarding|프록시 및 전달|プロキシ・転送|Proxy et transfert|Прокси и перенаправление
Push and distribution|푸시 및 배포|プッシュ・配布|Push et distribution|Рассылка и распространение
Quality and bitrate control|화질 및 비트레이트 조절|画質・ビットレート調整|Contrôle de la qualité et du débit|Управление качеством и битрейтом
Quality and format selection|화질 및 형식 선택|画質・形式選択|Choix de la qualité et du format|Выбор качества и формата
Quarantine management|격리 영역 관리|検疫ゾーン管理|Gestion de la quarantaine|Управление карантином
Quick actions|빠른 작업|クイックアクション|Actions rapides|Быстрые действия
Rails web framework|Rails 웹 프레임워크|Railsウェブフレームワーク|Framework web Rails|Веб-фреймворк Rails
Rapid prototyping|빠른 프로토타이핑|高速プロトタイピング|Prototypage rapide|Быстрое прототипирование
Real-time antivirus|실시간 백신|リアルタイムアンチウイルス|Antivirus en temps réel|Антивирус в реальном времени
Real-time collaboration|실시간 협업|リアルタイム共同編集|Collaboration en temps réel|Совместная работа в реальном времени
Recording and noise reduction|녹음 및 노이즈 제거|録音・ノイズ除去|Enregistrement et réduction du bruit|Запись и шумоподавление
Registry cleanup|레지스트리 정리|レジストリ清理|Nettoyage du registre|Очистка реестра
Registry management|레지스트리 관리|レジストリ管理|Gestion du registre|Управление реестром
Relevance ranking|관련성 순위|関連度ランキング|Classement par pertinence|Ранжирование по релевантности
Remote collaboration|원격 협업|リモートコラボレーション|Collaboration à distance|Удалённое сотрудничество
Remote control|원격 제어|リモート制御|Contrôle à distance|Удалённое управление
Remote editing support|원격 편집 지원|リモート編集対応|Prise en charge de l'édition à distance|Поддержка удалённого редактирования
Remote transfer|원격 전송|リモート転送|Transfert à distance|Удалённая передача
Report export|보고서 내보내기|レポートエクスポート|Export de rapports|Экспорт отчётов
Request building|요청 구성|リクエスト構築|Construction de requêtes|Формирование запросов
Resource monitoring|리소스 모니터링|リソース監視|Surveillance des ressources|Мониторинг ресурсов
Responsive adaptation|반응형 대응|レスポンシブ対応|Adaptation responsive|Адаптивный дизайн
Result export|결과 내보내기|結果エクスポート|Export des résultats|Экспорт результатов
Result highlighting|결과 강조|結果ハイライト|Mise en évidence des résultats|Подсветка результатов
Result ranking|결과 순위|結果ランキング|Classement des résultats|Ранжирование результатов
Result visualization|결과 시각화|結果可視化|Visualisation des résultats|Визуализация результатов
Resumable downloads|이어받기 다운로드|レジュームダウンロード|Téléchargements reprenables|Возобновляемая загрузка
Resumable transfers|이어받기 전송|レジューム転送|Transferts reprenables|Возобновляемая передача
Reverse proxy|리버스 프록시|リバースプロキシ|Proxy inverse|Обратный прокси
Rich standard library|풍부한 표준 라이브러리|豊富な標準ライブラリ|Bibliothèque standard riche|Богатая стандартная библиотека
Rich tooling ecosystem|풍부한 도구 생태계|豊富なツールエコシステム|Écosystème d'outils riche|Богатая экосистема инструментов
Routing and state management|라우팅 및 상태 관리|ルーティング・状態管理|Routage et gestion d'état|Маршрутизация и управление состоянием
Rule-based routing|규칙 기반 라우팅|ルールベースのルーティング|Routage basé sur des règles|Маршрутизация по правилам
Run open models locally|오픈 모델 로컬 실행|オープンモデルをローカル実行|Exécuter des modèles ouverts localement|Локальный запуск открытых моделей
SQL editor|SQL 편집기|SQLエディター|Éditeur SQL|Редактор SQL
SQL query and editing|SQL 쿼리 및 편집|SQLクエリ・編集|Requêtes et édition SQL|SQL-запросы и редактирование
SSH/SFTP remote access|SSH/SFTP 원격 접속|SSH/SFTPリモートアクセス|Accès distant SSH/SFTP|Удалённый доступ SSH/SFTP
Saved and synced sessions|저장 및 동기화된 세션|保存・同期されたセッション|Sessions enregistrées et synchronisées|Сохранённые и синхронизированные сессии
Scheduled full scans|예약 전체 검사|スケジュール全体スキャン|Analyses complètes planifiées|Запланированное полное сканирование
Screen sharing|화면 공유|画面共有|Partage d'écran|Демонстрация экрана
Screen/camera/audio capture|화면/카메라/오디오 캡처|画面・カメラ・音声キャプチャ|Capture d'écran, caméra et audio|Захват экрана, камеры и звука
Script automation|스크립트 자동화|スクリプト自動化|Automatisation par scripts|Автоматизация сценариями
Security reports|보안 보고서|セキュリティレポート|Rapports de sécurité|Отчёты по безопасности
Selections and cutouts|선택 및 컷아웃|選択・切り抜き|Sélections et détourage|Выделение и вырезание
Sensor data processing|센서 데이터 처리|センサーデータ処理|Traitement des données de capteurs|Обработка данных датчиков
Server-side scripting|서버 측 스크립팅|サーバーサイドスクリプト|Scripts côté serveur|Серверные сценарии
Shared folders|공유 폴더|共有フォルダー|Dossiers partagés|Общие папки
Shell integration|셸 통합|シェル連携|Intégration au shell|Интеграция с оболочкой
Simulation environment|시뮬레이션 환경|シミュレーション環境|Environnement de simulation|Среда моделирования
Smart completion and refactoring|스마트 자동완성 및 리팩터링|スマート補完・リファクタリング|Complétion intelligente et refactoring|Умное автодополнение и рефакторинг
Smart contract development|스마트 컨트랙트 개발|スマートコントラクト開発|Développement de contrats intelligents|Разработка смарт-контрактов
Snapshots and rollback|스냅샷 및 롤백|スナップショット・ロールバック|Instantanés et restauration|Снимки и откат
Source compilation|소스 컴파일|ソースコンパイル|Compilation du code source|Компиляция исходного кода
Source compilation and optimization|소스 컴파일 및 최적화|ソースコンパイル・最適化|Compilation et optimisation du code source|Компиляция и оптимизация исходного кода
Speed limits|속도 제한|速度制限|Limites de vitesse|Ограничения скорости
Split archives|분할 압축|分割アーカイブ|Archives fractionnées|Раздельные архивы
Splits and multiple buffers|분할 및 다중 버퍼|分割・複数バッファ|Splits et multiples buffers|Разделение и несколько буферов
Static analysis|정적 분석|静的解析|Analyse statique|Статический анализ
Static file serving|정적 파일 제공|静的ファイル配信|Service de fichiers statiques|Обслуживание статических файлов
Static single-binary builds|정적 단일 바이너리 빌드|静的単一バイナリビルド|Builds statiques en binaire unique|Статическая сборка одним файлом
Static type checking|정적 타입 검사|静的型チェック|Vérification statique des types|Статическая проверка типов
Streaming integration|스트리밍 연동|ストリーミング連携|Intégration du streaming|Интеграция стриминга
Strong password generation|강력한 비밀번호 생성|強力なパスワード生成|Génération de mots de passe robustes|Генерация надёжных паролей
Styling and layout tools|스타일 및 레이아웃 도구|スタイル・レイアウトツール|Outils de style et de mise en page|Инструменты стилей и вёрстки
Subtitle and audio track handling|자막 및 오디오 트랙 처리|字幕・音声トラック処理|Gestion des sous-titres et pistes audio|Обработка субтитров и аудиодорожек
Subtitle fetching|자막 가져오기|字幕取得|Récupération des sous-titres|Получение субтитров
Syntax highlighting and IntelliSense|구문 강조 및 인텔리센스|構文ハイライト・IntelliSense|Coloration syntaxique et IntelliSense|Подсветка синтаксиса и IntelliSense
Syntax highlighting and folding|구문 강조 및 코드 접기|構文ハイライト・折りたたみ|Coloration syntaxique et repli|Подсветка синтаксиса и сворачивание
Syntax highlighting for 80+ languages|80개 이상 언어 구문 강조|80言語以上の構文ハイライト|Coloration syntaxique pour 80+ langages|Подсветка синтаксиса 80+ языков
System API access|시스템 API 접근|システムAPIアクセス|Accès aux API système|Доступ к системным API
System cleanup|시스템 정리|システムクリーンアップ|Nettoyage du système|Очистка системы
System resource monitoring|시스템 리소스 모니터링|システムリソース監視|Surveillance des ressources système|Мониторинг системных ресурсов
Tabbed browsing|탭 브라우징|タブブラウジング|Navigation par onglets|Просмотр во вкладках
Tabs and split editing|탭 및 분할 편집|タブ・分割編集|Onglets et édition fractionnée|Вкладки и разделённое редактирование
Tabs and splits|탭 및 분할|タブ・分割|Onglets et splits|Вкладки и разделение
Task and schedule management|작업 및 일정 관리|タスク・スケジュール管理|Gestion des tâches et plannings|Управление задачами и расписанием
Team collaboration|팀 협업|チームコラボレーション|Collaboration d'équipe|Командная работа
Template library|템플릿 라이브러리|テンプレートライブラリ|Bibliothèque de modèles|Библиотека шаблонов
Test case generation|테스트 케이스 생성|テストケース生成|Génération de cas de test|Генерация тестовых случаев
Test case management|테스트 케이스 관리|テストケース管理|Gestion des cas de test|Управление тестовыми случаями
Test reports|테스트 보고서|テストレポート|Rapports de test|Отчёты о тестировании
Text voice and video|텍스트・음성・영상|テキスト・音声・動画|Texte, voix et vidéo|Текст, голос и видео
Theme templates|테마 템플릿|テーマテンプレート|Modèles de thèmes|Шаблоны тем
Tokenization and query|토큰화 및 쿼리|トークン化・クエリ|Tokenisation et requête|Токенизация и запрос
Toolchain integration|툴체인 통합|ツールチェーン連携|Intégration de la chaîne d'outils|Интеграция цепочки инструментов
Torrent support|토렌트 지원|トレント対応|Prise en charge des torrents|Поддержка торрентов
Traffic analysis|트래픽 분석|トラフィック分析|Analyse du trafic|Анализ трафика
Traffic capture|트래픽 캡처|トラフィックキャプチャ|Capture du trafic|Захват трафика
Traffic proxying|트래픽 프록시|トラフィックプロキシ|Proxy du trafic|Проксирование трафика
Transaction signing|트랜잭션 서명|トランザクション署名|Signature des transactions|Подпись транзакций
Two-factor authentication|2단계 인증|二要素認証|Authentification à deux facteurs|Двухфакторная аутентификация
UI customization|UI 사용자 지정|UIカスタマイズ|Personnalisation de l'interface|Настройка интерфейса
Unified class library|통합 클래스 라이브러리|統一クラスライブラリ|Bibliothèque de classes unifiée|Единая библиотека классов
VCS and database integration|VCS 및 데이터베이스 통합|VCS・データベース連携|Intégration VCS et base de données|Интеграция VCS и БД
VCS integration|VCS 통합|VCS連携|Intégration VCS|Интеграция VCS
Vast JVM libraries|방대한 JVM 라이브러리|膨大なJVMライブラリ|Vastes bibliothèques JVM|Огромные библиотеки JVM
Vast scientific libraries|방대한 과학 계산 라이브러리|膨大な科学計算ライブラリ|Vastes bibliothèques scientifiques|Огромные научные библиотеки
Vector drawing|벡터 드로잉|ベクター描画|Dessin vectoriel|Векторное рисование
Virtual environments|가상 환경|仮想環境|Environnements virtuels|Виртуальные окружения
Virtual networking|가상 네트워킹|仮想ネットワーク|Réseau virtuel|Виртуальная сеть
Visual conflict resolution|시각적 충돌 해결|視覚的な競合解決|Résolution visuelle des conflits|Визуальное разрешение конфликтов
Visual data management|시각적 데이터 관리|ビジュアルデータ管理|Gestion visuelle des données|Визуальное управление данными
Visual form designer|비주얼 폼 디자이너|ビジュアルフォームデザイナー|Concepteur de formulaires visuel|Визуальный конструктор форм
Visual schema design|시각적 스키마 설계|ビジュアルスキーマ設計|Conception visuelle du schéma|Визуальное проектирование схемы
Vulnerability detection|취약점 탐지|脆弱性検出|Détection des vulnérabilités|Обнаружение уязвимостей
Vulnerability scanning|취약점 스캔|脆弱性スキャン|Analyse des vulnérabilités|Сканирование уязвимостей
Wallet and key management|지갑 및 키 관리|ウォレット・鍵管理|Gestion des portefeuilles et clés|Управление кошельками и ключами
Watermarking|워터마크 삽입|透かし入れ|Filigranage|Наложение водяного знака
Weak credential checks|취약 계정 확인|弱い認証情報チェック|Vérification des identifiants faibles|Проверка слабых учётных данных
Web page enhancement|웹 페이지 기능 강화|ウェブページ機能強化|Amélioration des pages web|Расширение возможностей веб-страниц
Write once run anywhere|한 번 작성 어디서나 실행|一度書けばどこでも実行|Écrire une fois, exécuter partout|Написать один раз — запускать везде
Zero-cost abstractions|제로 비용 추상화|ゼロコスト抽象化|Abstractions à coût nul|Абстракции с нулевыми затратами
npm/yarn/pnpm package managers|npm/yarn/pnpm 패키지 관리자|npm/yarn/pnpmパッケージマネージャー|Gestionnaires de paquets npm/yarn/pnpm|Менеджеры пакетов npm/yarn/pnpm
`;
const IDX = { ko: 0, ja: 1, fr: 2, ru: 3 };
const MAP = Object.create(null);
for (const line of RAW.split('\n')) {
  const p = line.split('|');
  if (p.length === 5) MAP[p[0]] = [p[1], p[2], p[3], p[4]];
}
function translateFeatures(feats, lang) {
  const i = IDX[lang];
  if (i === undefined || !Array.isArray(feats)) return feats || [];
  return feats.map((f) => (MAP[f] && MAP[f][i]) ? MAP[f][i] : f);
}
module.exports = { FEAT_I18N: MAP, translateFeatures, featCount: Object.keys(MAP).length };

/* 常用软件名多语映射：key 为英文名小写，value 为五语显示名。
 * 无公认译名的语种一律保留原名（不编造译名）；供 sources.js 的 toObsItem 附加 nameI18n。 */
const NAME_I18N = {
  '1password': { zh: '1Password', ko: '1Password', ja: '1Password', fr: '1Password', ru: '1Password' },
  '115chrome': { zh: '115 浏览器', ko: '115Chrome', ja: '115Chrome', fr: '115Chrome', ru: '115Chrome' },
  '360chrome': { zh: '360 极速浏览器', ko: '360Chrome', ja: '360Chrome', fr: '360Chrome', ru: '360Chrome' },
  '360cleanmaster': { zh: '360 清理大师', ko: '360CleanMaster', ja: '360CleanMaster', fr: '360CleanMaster', ru: '360CleanMaster' },
  '360se': { zh: '360 安全浏览器', ko: '360SE', ja: '360SE', fr: '360SE', ru: '360SE' },
  '360zip': { zh: '360 压缩', ko: '360Zip', ja: '360Zip', fr: '360Zip', ru: '360Zip' },
  '7-zip': { zh: '7-Zip', ko: '7-Zip', ja: '7-Zip', fr: '7-Zip', ru: '7-Zip' },
  '7zip': { zh: '7-Zip', ko: '7-Zip', ja: '7-Zip', fr: '7-Zip', ru: '7-Zip' },
  'adobe acrobat': { zh: 'Adobe Acrobat', ko: 'Adobe Acrobat', ja: 'Adobe Acrobat', fr: 'Adobe Acrobat', ru: 'Adobe Acrobat' },
  'adobe photoshop': { zh: 'Adobe Photoshop', ko: 'Adobe Photoshop', ja: 'Adobe Photoshop', fr: 'Adobe Photoshop', ru: 'Adobe Photoshop' },
  'adobe premiere pro': { zh: 'Adobe Premiere Pro', ko: 'Adobe Premiere Pro', ja: 'Adobe Premiere Pro', fr: 'Adobe Premiere Pro', ru: 'Adobe Premiere Pro' },
  'android studio': { zh: 'Android Studio', ko: 'Android Studio', ja: 'Android Studio', fr: 'Android Studio', ru: 'Android Studio' },
  'anydesk': { zh: 'AnyDesk', ko: 'AnyDesk', ja: 'AnyDesk', fr: 'AnyDesk', ru: 'AnyDesk' },
  'apache http server': { zh: 'Apache HTTP Server', ko: 'Apache HTTP Server', ja: 'Apache HTTP Server', fr: 'Apache HTTP Server', ru: 'Apache HTTP Server' },
  'audacity': { zh: 'Audacity', ko: 'Audacity', ja: 'Audacity', fr: 'Audacity', ru: 'Audacity' },
  'bitwarden': { zh: 'Bitwarden', ko: 'Bitwarden', ja: 'Bitwarden', fr: 'Bitwarden', ru: 'Bitwarden' },
  'blender': { zh: 'Blender', ko: 'Blender', ja: 'Blender', fr: 'Blender', ru: 'Blender' },
  'ccleaner': { zh: 'CCleaner', ko: 'CCleaner', ja: 'CCleaner', fr: 'CCleaner', ru: 'CCleaner' },
  'chrome': { zh: '谷歌浏览器', ko: '구글 크롬', ja: 'Google Chrome', fr: 'Google Chrome', ru: 'Google Chrome' },
  'cursor': { zh: 'Cursor', ko: 'Cursor', ja: 'Cursor', fr: 'Cursor', ru: 'Cursor' },
  'davinci resolve': { zh: 'DaVinci Resolve', ko: 'DaVinci Resolve', ja: 'DaVinci Resolve', fr: 'DaVinci Resolve', ru: 'DaVinci Resolve' },
  'dbeaver': { zh: 'DBeaver', ko: 'DBeaver', ja: 'DBeaver', fr: 'DBeaver', ru: 'DBeaver' },
  'discord': { zh: 'Discord', ko: 'Discord', ja: 'Discord', fr: 'Discord', ru: 'Discord' },
  'docker': { zh: 'Docker', ko: 'Docker', ja: 'Docker', fr: 'Docker', ru: 'Docker' },
  'docker desktop': { zh: 'Docker Desktop', ko: 'Docker Desktop', ja: 'Docker Desktop', fr: 'Docker Desktop', ru: 'Docker Desktop' },
  'dockerdesktop': { zh: 'Docker Desktop', ko: 'Docker Desktop', ja: 'Docker Desktop', fr: 'Docker Desktop', ru: 'Docker Desktop' },
  'eclipse': { zh: 'Eclipse', ko: 'Eclipse', ja: 'Eclipse', fr: 'Eclipse', ru: 'Eclipse' },
  'everything': { zh: 'Everything', ko: 'Everything', ja: 'Everything', fr: 'Everything', ru: 'Everything' },
  'ffmpeg': { zh: 'FFmpeg', ko: 'FFmpeg', ja: 'FFmpeg', fr: 'FFmpeg', ru: 'FFmpeg' },
  'figma': { zh: 'Figma', ko: 'Figma', ja: 'Figma', fr: 'Figma', ru: 'Figma' },
  'filezilla': { zh: 'FileZilla', ko: 'FileZilla', ja: 'FileZilla', fr: 'FileZilla', ru: 'FileZilla' },
  'firefox': { zh: '火狐浏览器', ko: '파이어폭스', ja: 'Firefox', fr: 'Firefox', ru: 'Firefox' },
  'foxit pdf editor': { zh: '福昕 PDF 编辑器', ko: 'Foxit PDF Editor', ja: 'Foxit PDF Editor', fr: 'Foxit PDF Editor', ru: 'Foxit PDF Editor' },
  'foxit reader': { zh: '福昕 PDF 阅读器', ko: 'Foxit Reader', ja: 'Foxit Reader', fr: 'Foxit Reader', ru: 'Foxit Reader' },
  'gimp': { zh: 'GIMP', ko: 'GIMP', ja: 'GIMP', fr: 'GIMP', ru: 'GIMP' },
  'git': { zh: 'Git', ko: 'Git', ja: 'Git', fr: 'Git', ru: 'Git' },
  'github desktop': { zh: 'GitHub Desktop', ko: 'GitHub Desktop', ja: 'GitHub Desktop', fr: 'GitHub Desktop', ru: 'GitHub Desktop' },
  'godot': { zh: 'Godot', ko: 'Godot', ja: 'Godot', fr: 'Godot', ru: 'Godot' },
  'google chrome': { zh: '谷歌浏览器', ko: '구글 크롬', ja: 'Google Chrome', fr: 'Google Chrome', ru: 'Google Chrome' },
  'google drive': { zh: 'Google 云端硬盘', ko: 'Google 드라이브', ja: 'Google ドライブ', fr: 'Google Drive', ru: 'Google Диск' },
  'google earth': { zh: 'Google 地球', ko: 'Google 어스', ja: 'Google アース', fr: 'Google Earth', ru: 'Google Планета Земля' },
  'google translate': { zh: 'Google 翻译', ko: 'Google 번역', ja: 'Google 翻訳', fr: 'Google Traduction', ru: 'Google Переводчик' },
  'handbrake': { zh: 'HandBrake', ko: 'HandBrake', ja: 'HandBrake', fr: 'HandBrake', ru: 'HandBrake' },
  'inkscape': { zh: 'Inkscape', ko: 'Inkscape', ja: 'Inkscape', fr: 'Inkscape', ru: 'Inkscape' },
  'intellij idea': { zh: 'IntelliJ IDEA', ko: 'IntelliJ IDEA', ja: 'IntelliJ IDEA', fr: 'IntelliJ IDEA', ru: 'IntelliJ IDEA' },
  'java': { zh: 'Java', ko: 'Java', ja: 'Java', fr: 'Java', ru: 'Java' },
  'jupyter': { zh: 'Jupyter', ko: 'Jupyter', ja: 'Jupyter', fr: 'Jupyter', ru: 'Jupyter' },
  'keepass': { zh: 'KeePass', ko: 'KeePass', ja: 'KeePass', fr: 'KeePass', ru: 'KeePass' },
  'keepassxc': { zh: 'KeePassXC', ko: 'KeePassXC', ja: 'KeePassXC', fr: 'KeePassXC', ru: 'KeePassXC' },
  'kdenlive': { zh: 'Kdenlive', ko: 'Kdenlive', ja: 'Kdenlive', fr: 'Kdenlive', ru: 'Kdenlive' },
  'kubernetes': { zh: 'Kubernetes', ko: 'Kubernetes', ja: 'Kubernetes', fr: 'Kubernetes', ru: 'Kubernetes' },
  'libreoffice': { zh: 'LibreOffice', ko: 'LibreOffice', ja: 'LibreOffice', fr: 'LibreOffice', ru: 'LibreOffice' },
  'microsoft edge': { zh: '微软 Edge 浏览器', ko: 'Microsoft Edge', ja: 'Microsoft Edge', fr: 'Microsoft Edge', ru: 'Microsoft Edge' },
  'microsoft office': { zh: '微软 Office', ko: 'Microsoft Office', ja: 'Microsoft Office', fr: 'Microsoft Office', ru: 'Microsoft Office' },
  'microsoft teams': { zh: 'Microsoft Teams', ko: 'Microsoft Teams', ja: 'Microsoft Teams', fr: 'Microsoft Teams', ru: 'Microsoft Teams' },
  'microsoft word': { zh: 'Microsoft Word', ko: 'Microsoft Word', ja: 'Microsoft Word', fr: 'Microsoft Word', ru: 'Microsoft Word' },
  'minecraft': { zh: '我的世界', ko: '마인크래프트', ja: 'マインクラフト', fr: 'Minecraft', ru: 'Minecraft' },
  'mobaxterm': { zh: 'MobaXterm', ko: 'MobaXterm', ja: 'MobaXterm', fr: 'MobaXterm', ru: 'MobaXterm' },
  'mongodb': { zh: 'MongoDB', ko: 'MongoDB', ja: 'MongoDB', fr: 'MongoDB', ru: 'MongoDB' },
  'mozilla firefox': { zh: '火狐浏览器', ko: '모질라 파이어폭스', ja: 'Mozilla Firefox', fr: 'Mozilla Firefox', ru: 'Mozilla Firefox' },
  'mozilla thunderbird': { zh: '雷鸟邮件客户端', ko: '모질라 썬더버드', ja: 'Mozilla Thunderbird', fr: 'Mozilla Thunderbird', ru: 'Mozilla Thunderbird' },
  'mysql': { zh: 'MySQL', ko: 'MySQL', ja: 'MySQL', fr: 'MySQL', ru: 'MySQL' },
  'navicat': { zh: 'Navicat', ko: 'Navicat', ja: 'Navicat', fr: 'Navicat', ru: 'Navicat' },
  'nginx': { zh: 'nginx', ko: 'nginx', ja: 'nginx', fr: 'nginx', ru: 'nginx' },
  'node.js': { zh: 'Node.js', ko: 'Node.js', ja: 'Node.js', fr: 'Node.js', ru: 'Node.js' },
  'notepad': { zh: '记事本', ko: '메모장', ja: 'メモ帳', fr: 'Bloc-notes', ru: 'Блокнот' },
  'notepad++': { zh: 'Notepad++', ko: 'Notepad++', ja: 'Notepad++', fr: 'Notepad++', ru: 'Notepad++' },
  'notion': { zh: 'Notion', ko: 'Notion', ja: 'Notion', fr: 'Notion', ru: 'Notion' },
  'obs studio': { zh: 'OBS Studio', ko: 'OBS Studio', ja: 'OBS Studio', fr: 'OBS Studio', ru: 'OBS Studio' },
  'obsidian': { zh: 'Obsidian', ko: 'Obsidian', ja: 'Obsidian', fr: 'Obsidian', ru: 'Obsidian' },
  'php': { zh: 'PHP', ko: 'PHP', ja: 'PHP', fr: 'PHP', ru: 'PHP' },
  'postgresql': { zh: 'PostgreSQL', ko: 'PostgreSQL', ja: 'PostgreSQL', fr: 'PostgreSQL', ru: 'PostgreSQL' },
  'postman': { zh: 'Postman', ko: 'Postman', ja: 'Postman', fr: 'Postman', ru: 'Postman' },
  'photoshop': { zh: 'Adobe Photoshop', ko: 'Adobe Photoshop', ja: 'Adobe Photoshop', fr: 'Adobe Photoshop', ru: 'Adobe Photoshop' },
  'putty': { zh: 'PuTTY', ko: 'PuTTY', ja: 'PuTTY', fr: 'PuTTY', ru: 'PuTTY' },
  'pycharm': { zh: 'PyCharm', ko: 'PyCharm', ja: 'PyCharm', fr: 'PyCharm', ru: 'PyCharm' },
  'python': { zh: 'Python', ko: 'Python', ja: 'Python', fr: 'Python', ru: 'Python' },
  'qbittorrent': { zh: 'qBittorrent', ko: 'qBittorrent', ja: 'qBittorrent', fr: 'qBittorrent', ru: 'qBittorrent' },
  'redis': { zh: 'Redis', ko: 'Redis', ja: 'Redis', fr: 'Redis', ru: 'Redis' },
  'rust': { zh: 'Rust', ko: 'Rust', ja: 'Rust', fr: 'Rust', ru: 'Rust' },
  'rustdesk': { zh: 'RustDesk', ko: 'RustDesk', ja: 'RustDesk', fr: 'RustDesk', ru: 'RustDesk' },
  'shotcut': { zh: 'Shotcut', ko: 'Shotcut', ja: 'Shotcut', fr: 'Shotcut', ru: 'Shotcut' },
  'slack': { zh: 'Slack', ko: 'Slack', ja: 'Slack', fr: 'Slack', ru: 'Slack' },
  'spotify': { zh: 'Spotify', ko: 'Spotify', ja: 'Spotify', fr: 'Spotify', ru: 'Spotify' },
  'sqlite': { zh: 'SQLite', ko: 'SQLite', ja: 'SQLite', fr: 'SQLite', ru: 'SQLite' },
  'steam': { zh: 'Steam', ko: 'Steam', ja: 'Steam', fr: 'Steam', ru: 'Steam' },
  'sublime text': { zh: 'Sublime Text', ko: 'Sublime Text', ja: 'Sublime Text', fr: 'Sublime Text', ru: 'Sublime Text' },
  'teamviewer': { zh: 'TeamViewer', ko: 'TeamViewer', ja: 'TeamViewer', fr: 'TeamViewer', ru: 'TeamViewer' },
  'telegram': { zh: '电报', ko: '텔레그램', ja: 'テレグラム', fr: 'Telegram', ru: 'Telegram' },
  'thunderbird': { zh: '雷鸟邮件客户端', ko: '썬더버드', ja: 'Thunderbird', fr: 'Thunderbird', ru: 'Thunderbird' },
  'unity': { zh: 'Unity', ko: 'Unity', ja: 'Unity', fr: 'Unity', ru: 'Unity' },
  'unreal engine': { zh: 'Unreal Engine', ko: 'Unreal Engine', ja: 'Unreal Engine', fr: 'Unreal Engine', ru: 'Unreal Engine' },
  'virtualbox': { zh: 'VirtualBox', ko: 'VirtualBox', ja: 'VirtualBox', fr: 'VirtualBox', ru: 'VirtualBox' },
  'vlc': { zh: 'VLC 媒体播放器', ko: 'VLC 미디어 플레이어', ja: 'VLC メディアプレーヤー', fr: 'VLC lecteur multimédia', ru: 'VLC медиаплеер' },
  'vlc media player': { zh: 'VLC 媒体播放器', ko: 'VLC 미디어 플레이어', ja: 'VLC メディアプレーヤー', fr: 'VLC lecteur multimédia', ru: 'VLC медиаплеер' },
  'visual studio': { zh: 'Visual Studio', ko: 'Visual Studio', ja: 'Visual Studio', fr: 'Visual Studio', ru: 'Visual Studio' },
  'visual studio code': { zh: 'Visual Studio Code', ko: 'Visual Studio Code', ja: 'Visual Studio Code', fr: 'Visual Studio Code', ru: 'Visual Studio Code' },
  'vscode': { zh: 'Visual Studio Code', ko: 'Visual Studio Code', ja: 'Visual Studio Code', fr: 'Visual Studio Code', ru: 'Visual Studio Code' },
  'wechat': { zh: '微信', ko: '위챗', ja: 'WeChat', fr: 'WeChat', ru: 'WeChat' },
  'webstorm': { zh: 'WebStorm', ko: 'WebStorm', ja: 'WebStorm', fr: 'WebStorm', ru: 'WebStorm' },
  'winscp': { zh: 'WinSCP', ko: 'WinSCP', ja: 'WinSCP', fr: 'WinSCP', ru: 'WinSCP' },
  'winrar': { zh: 'WinRAR', ko: 'WinRAR', ja: 'WinRAR', fr: 'WinRAR', ru: 'WinRAR' },
  'windows media player': { zh: 'Windows 媒体播放器', ko: 'Windows 미디어 플레이어', ja: 'Windows メディアプレーヤー', fr: 'Lecteur Windows Media', ru: 'Проигрыватель Windows Media' },
  'xcode': { zh: 'Xcode', ko: 'Xcode', ja: 'Xcode', fr: 'Xcode', ru: 'Xcode' },
  'zoom': { zh: 'Zoom', ko: 'Zoom', ja: 'Zoom', fr: 'Zoom', ru: 'Zoom' },
};
module.exports.NAME_I18N = NAME_I18N;
module.exports.nameI18nCount = Object.keys(NAME_I18N).length;
