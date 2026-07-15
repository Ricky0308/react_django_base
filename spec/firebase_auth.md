# Firebase Auth Migration

## 概要

現在の認証基盤は Django の `AUTH_USER_MODEL`、JWT cookie、refresh token、`localStorage` を組み合わせた構成になっているが、本仕様ではこれを Firebase Authentication ベースへ移行する。認証の正本は Firebase に集約し、アプリケーション DB には `email` `username` `profile_text` を保存しない構成へ変更する。

ログインはフロントエンドで Firebase Auth を用いて実行し、ログイン直後に取得した Firebase ID token を Django バックエンドへ送信する。バックエンドは Firebase Admin SDK を使って token を検証し、対応する最小 User レコードを `firebase_uid` で取得または作成したうえで、`HttpOnly` `Secure` な session cookie を発行する。

ログイン後の通常 API リクエストでは、ブラウザが session cookie を自動送信し、Django の認証クラスが cookie を検証して `uid` を取り出す。この `uid` から最小 User モデルを復元して `request.user` に設定することで、既存の Django / DRF の認証・認可の書き方をできるだけ保ちながら、Firebase を使った安全な認証方式へ移行する。

## 実装内容

- Firebase Authentication を認証の正本として採用する。
- Django 側の User モデルは `firebase_uid` のみを保持する最小構成へ変更する。
- Django DB から `email` `username` `profile_text` を削除する。
- `Profile` モデルおよび関連 serializer、view、signal を廃止する。
- Firebase Admin SDK をバックエンドへ導入し、環境変数または秘密情報から初期化できるようにする。
- Django に Firebase session cookie 用の認証クラスを追加する。
- 認証クラスは cookie を検証し、`firebase_uid` から User を取得して `request.user` を復元する。
- フロントエンドに Firebase Web SDK を導入し、ログインを Firebase Auth 経由へ変更する。
- フロントエンドはログイン成功後に Firebase ID token を取得し、Django の session login API へ送信する。
- バックエンドは `session-login` API で ID token を検証し、session cookie を発行する。
- バックエンドは `session-logout` API で session cookie を削除する。
- バックエンドはログイン状態確認用の `session-user` API を提供する。
- 既存の `/auth/token/` `/auth/token/refresh/` `/auth/sign-up/` `/auth/password-reset/` `/auth/reset-email/` など、Django 主導の認証 API を廃止する。
- フロントエンドの Redux 認証 state は `uid` と認証状態を中心とした最小構成へ変更する。
- `localStorage` を使ったユーザー情報保持を廃止する。
- 401 時の refresh token 再試行処理を廃止する。
- 起動時の認証状態確認は Firebase client state ではなく Django の session-user API を用いて行う。
- `EmailSection` `UsernameSection` `ProfileTextSection` など、廃止対象データに依存する UI を削除する。
- 既存の `request.user.email` `request.user.username` 前提コードを `firebase_uid` 前提へ置き換える。
- cookie の属性は `HttpOnly` `Secure` `SameSite` `Max-Age` を明示的に設定する。
- 開発環境と本番環境で cookie と CORS の設定を切り替えられるようにする。

## 実装Unit

### Unit 1: Firebase 導入と環境変数整理

- `frontend/package.json` に Firebase Web SDK を追加する。
- `docker/backend/requirements.txt` に Firebase Admin SDK を追加する。
- `frontend/src` 配下に Firebase 初期化用モジュールを追加し、フロント用 Firebase 設定を `.env` から読むようにする。
- `backend/config/settings.py` に Firebase Admin 初期化で使う設定値と、session cookie 名・有効期限・`Secure` `SameSite` などの設定値を追加する。
- `README.md` または環境変数サンプルに、追加が必要な Firebase 関連 env を追記する。

#### テスト項目

- [x] Firebase 関連 env が未設定のとき、バックエンド初期化処理が明示的な設定エラーを返す。
- [x] Firebase 関連 env が設定されているとき、設定値を参照して認証クラスや session API が起動できる。
- [x] session cookie 設定値が `settings.py` から参照できる。

### Unit 2: Django 最小 User モデルへの変更

- `backend/authentication/models.py` の User モデルを `firebase_uid` を主軸にした最小構成へ変更する。
- `backend/authentication/serializers.py` から `email` `username` `pending_email` `profile` を前提にした serializer を削除する。
- `backend/Profile/models.py` `backend/Profile/serializers.py` `backend/Profile/views.py` `backend/Profile/signals.py` の Profile 関連実装を削除対象として整理する。
- `backend/config/settings.py` の `AUTH_USER_MODEL` は維持しつつ、新しい User モデル定義に合わせて不要な認証前提を外す。

#### テスト項目

- [x] User モデルが `firebase_uid` を使って作成できる。
- [x] 同じ `firebase_uid` で User が重複作成されない。
- [x] User モデルが `email` `username` `profile` を前提にしなくても import と ORM 操作が成立する。

### Unit 3: Firebase session cookie 認証基盤の実装

- `backend/authentication/authentication.py` を Firebase session cookie 検証用の認証クラスへ置き換える。
- 認証クラス内で cookie から session token を読み、Firebase Admin SDK で検証し、`firebase_uid` から User を `get_or_create` する。
- `backend/config/settings.py` の `REST_FRAMEWORK` 設定を新しい認証クラスへ差し替える。
- `backend/config/permissions.py` の `request.user.id` 前提を見直し、最小 User でも成立する権限制御へ寄せる。

#### テスト項目

- [x] 有効な session cookie を送ると認証クラスが `request.user` を復元する。
- [x] 認証クラスが `firebase_uid` から User を `get_or_create` できる。
- [x] session cookie がない場合、認証クラスは未認証として扱う。
- [x] 無効または失効した session cookie の場合、認証エラーになる。

### Unit 4: session 系 API の追加

- `backend/authentication/views.py` に `session-login` `session-logout` `session-user` の view を追加する。
- `session-login` では Firebase ID token を検証し、User の取得または作成と session cookie 発行を行う。
- `session-logout` では cookie を削除し、必要なら Firebase 側セッション失効に対応できる余地を残す。
- `session-user` では `request.user` から `firebase_uid` を返す。
- `backend/authentication/urls.py` を更新し、新しい session 系 endpoint を公開する。

#### テスト項目

- [x] `session-login` に有効な ID token を送ると 200 が返り、session cookie が発行される。
- [x] `session-login` に無効な ID token を送ると 401 または 400 が返る。
- [x] `session-login` 成功時に `firebase_uid` を持つ User が作成または再利用される。
- [x] `session-user` は認証済みリクエストで `firebase_uid` を返す。
- [x] `session-user` は未認証リクエストで 401 を返す。
- [x] `session-logout` は session cookie を削除する。

### Unit 5: フロントエンドのログイン処理切り替え

- `frontend/src/features/api/authService.ts` を Firebase Auth ベースの login/logout フローへ書き換える。
- `frontend/src/pages/Login.tsx` を Firebase Auth でログインし、その後 `session-login` API を呼ぶ画面へ変更する。
- `frontend/src/pages/Logout.tsx` が Django の `session-logout` と Firebase `signOut()` の両方を実行するようにする。
- 必要に応じて `frontend/src/config/api.ts` に session 系 API endpoint を追加する。

#### テスト項目

- [x] login 処理が Firebase Auth の sign-in を呼んだ後に `session-login` API を呼ぶ。
- [x] login 失敗時に `session-login` API を呼ばない。
- [x] logout 処理が `session-logout` API と Firebase `signOut()` を両方呼ぶ。
- [x] session 系 API endpoint がフロントから参照できる。

### Unit 6: フロントエンドの認証状態管理切り替え

- `frontend/src/features/auth/authSlice.ts` の user state を `firebase_uid` と認証状態中心の最小構成へ変更する。
- `frontend/src/App.tsx` と `frontend/src/hooks/useAuthRedirect.tsx` の初期認証確認を `session-user` API ベースへ変更する。
- `frontend/src/features/api/baseService.ts` から refresh token 前提の 401 再試行処理を削除する。
- `frontend/src/middleware/localStorageMiddleware.ts` を削除し、`localStorage` への user 保存処理を廃止する。

#### テスト項目

- [x] アプリ起動時に `session-user` API を使って認証状態を初期化する。
- [x] Redux の認証 state が `firebase_uid` を保持できる。
- [x] 401 発生時に旧 refresh endpoint を再試行しない。
- [x] 認証 state 更新時に `localStorage` へ user 情報を書き込まない。

### Unit 7: 不要な認証・プロフィール機能の削除

- `backend/authentication/views.py` から signup、password reset、email change、JWT login/refresh などの旧認証 API を削除する。
- `backend/authentication/urls.py` から廃止した endpoint を外す。
- `frontend/src/pages/PasswordReset.tsx` `frontend/src/pages/PasswordResetConfirm.tsx` `frontend/src/pages/EmailResetConfirm.tsx` の扱いを整理し、不要な画面は削除する。
- `frontend/src/components/settings/UserInfo.tsx` `EmailSection.tsx` `UsernameSection.tsx` `ProfileTextSection.tsx` を削除または簡素化する。
- `frontend/src/App.tsx` の route 定義から不要な認証・プロフィール画面を外す。

#### テスト項目

- [x] 廃止した backend endpoint へアクセスすると 404 になる。
- [x] backend コード内で `request.user.email` `request.user.username` 依存が残っていない。
- [x] signup は残しつつ、不要画面の route が `App.tsx` から外れている。
- [x] 設定画面やプロフィール画面が削除済み state でも描画エラーを起こさない。

### Unit 8: 設定・CORS・cookie セキュリティの調整

- `backend/config/settings.py` から SimpleJWT 前提の設定値を削除する。
- `backend/config/settings.py` の CORS、CSRF、cookie 設定を session cookie 前提に整理する。
- `frontend/src/features/api/baseService.ts` の `credentials: 'include'` は維持し、cookie ベース通信に合わせて不要な header ロジックを整理する。
- `docker/docker-compose.yml` と関連 env 設定で、開発環境でも Firebase と cookie が動く構成を確認できるようにする。

#### テスト項目

- [x] `settings.py` から SimpleJWT 前提の認証設定が除去されている。
- [x] session API へのリクエストが `credentials: 'include'` を使って送信される。
- [x] cookie 名、有効期限、`SameSite` などの設定値が session cookie 発行時に反映される。
- [x] CORS 設定が credentials 付きリクエストを許可している。

### Unit 9: 手作業で行うテスト

- [ ] Firebase の実ユーザーでログインできる。
- [ ] 公開 signup で Firebase アカウントを新規作成できる。
- [ ] ログイン失敗時にフロントで適切なエラー表示が出る。
- [ ] signup 失敗時に `email-already-in-use` `weak-password` `rate limit` が適切に表示される。
- [ ] ログイン後にブラウザの再読み込みをしても認証状態が維持される。
- [ ] 新しいタブを開いてもログイン済みとして扱われる。
- [ ] ブラウザ DevTools 上で session cookie が `HttpOnly` `Secure` `SameSite` の想定どおりに保存されている。
- [ ] ブラウザ DevTools 上で `localStorage` に user 情報が保存されていない。
- [ ] ログアウト後に protected API へアクセスすると未認証になる。
- [ ] Docker を使った開発環境で cookie と CORS が実際に期待どおり動作する。
- [ ] 不要になった password reset、profile 関連の廃止画面へ遷移できない。

## 追加仕様: Firebase Auth ベースのサインアップ

### 目的

- 一般ユーザーが Firebase Console を使わずに、このサービスの UI からアカウントを作成できるようにする。
- ユーザー作成の正本は引き続き Firebase Authentication に置き、Django 側では最小 `User(firebase_uid)` だけを管理する。
- 既存の `session-login` API を再利用し、サインアップ直後にそのままログイン済み状態へ遷移できるようにする。

### サインアップフロー

- フロントエンドの `Signup` 画面で `email` `password` を入力する。
- フロントエンドが Firebase Web SDK の `createUserWithEmailAndPassword()` を呼び、Firebase Auth にアカウントを作成する。
- Firebase の作成成功後、必要に応じて `sendEmailVerification()` を呼び、確認メールを送る。
- フロントエンドが Firebase の `id_token` を取得し、既存の `session-login` API に送る。
- Django は `session-login` で token を検証し、`firebase_uid` を持つ最小 `User` を `get_or_create` して session cookie を返す。
- フロントエンドは Redux state を更新し、トップ画面または onboarding 画面へ遷移する。

### 実装内容

- `frontend/src/pages/Signup.tsx` を Firebase Auth ベースで復活させる。
- `frontend/src/features/api/authService.ts` に Firebase サインアップ用メソッドを追加する。
- サインアップメソッドは `createUserWithEmailAndPassword()` の成功後に `session-login` を呼ぶ。
- Firebase のメール確認を使う場合は `sendEmailVerification()` を呼び、画面上で案内メッセージを出す。
- `frontend/src/App.tsx` に `signup` route を戻す。
- `frontend/src/config/api.ts` は新しい Django signup API を追加せず、既存の `session-login` を再利用する。
- Django backend には専用の signup endpoint を追加しない。
- Django backend では引き続き `session-login` のみが Firebase 側の user 作成後の受け口になる。
- `session-login` はサインアップ直後の初回ログインでも既存ログインと同じ挙動をする。
- エラー表示は Firebase SDK のエラーコードをもとに、`email-already-in-use` `invalid-email` `weak-password` などをユーザー向けメッセージへ変換する。

### 仕様上の前提

- アカウント作成は Firebase Authentication の Email/Password provider を有効にしていることを前提とする。
- signup は一般公開し、ログイン前のユーザーでも `/signup` から利用できる。
- Django DB に `email` `username` `profile_text` は保存しない。
- Django 側でアカウント作成処理やパスワード保存処理は持たない。
- サインアップ完了時点で Firebase 側に user が存在していれば、Django 側の最小 `User` は `session-login` 時に自動生成される。

### 検討事項

- メール確認前のユーザーにも session cookie を発行してよいか。
- メール確認前のユーザーに対して、どの画面や操作を制限するか。
- abuse 対策として Firebase 側の保護に加えて、Django の `session-login` に rate limit を入れる。
- 必要に応じて将来的に reCAPTCHA や Firebase App Check を追加する。

### テスト項目

- [x] signup 処理が Firebase Auth の `createUserWithEmailAndPassword()` を呼ぶ。
- [x] signup 成功後に `session-login` API を呼ぶ。
- [ ] signup 成功時に `session-user` で `firebase_uid` を取得できる。
- [x] `email-already-in-use` のとき、ユーザー向けエラー表示が出る。
- [x] `weak-password` のとき、ユーザー向けエラー表示が出る。
- [x] `session-login` に rate limit が設定され、短時間の連続試行を 429 で抑止できる。
- [ ] signup 後にブラウザ再読み込みをしても認証状態が維持される。

## 追加仕様: パスワード再設定とメールアドレス変更

### 目的

- パスワード再設定とメールアドレス変更を、Django ではなくフロントエンドから完結できるようにする。
- 認証情報の正本は引き続き Firebase Authentication に置き、Django 側では `firebase_uid` ベースの session 認証だけを維持する。
- ユーザー向けには内部実装を意識させず、ログイン画面と設定画面から自然に操作できるようにする。

### フロー

- パスワード再設定はログイン画面から `forgot-password` 画面へ遷移し、メールアドレス入力後に再設定メールを送る。
- メールアドレス変更は設定画面の `Security` セクションから行い、現在のパスワードで再認証したうえで確認メールを送る。
- パスワード再設定もメールアドレス変更も、Django 側に専用 API は追加せず Firebase Web SDK の標準フローを使う。
- メールアドレス変更の完了は確認メール経由で行い、Django の session cookie 自体は `uid` ベースのため再生成を必須にしない。

### 実装内容

- `frontend/src/pages/ForgotPassword.tsx` を追加し、再設定メール送信画面を実装する。
- `frontend/src/pages/Login.tsx` にパスワード再設定への導線を追加する。
- `frontend/src/features/api/authService.ts` に `sendPasswordReset()` を追加する。
- `frontend/src/features/api/authService.ts` に `requestEmailChange()` を追加する。
- `requestEmailChange()` は `EmailAuthProvider.credential()` と `reauthenticateWithCredential()` を使って再認証したあと `verifyBeforeUpdateEmail()` を呼ぶ。
- `frontend/src/components/settings/SecuritySettings.tsx` を追加し、パスワード再設定とメールアドレス変更 UI をまとめる。
- `frontend/src/pages/Settings.tsx` に `Security` セクションを追加する。
- ユーザー向けエラー表示は `frontend/src/features/api/firebaseAuthErrors.ts` に寄せて、再ログイン要求やレート制限も自然な文言へ変換する。
- Django backend には password reset / email change 専用 endpoint を追加しない。

### テスト項目

- [x] パスワード再設定で `sendPasswordResetEmail()` を呼ぶ。
- [x] メールアドレス変更で `reauthenticateWithCredential()` と `verifyBeforeUpdateEmail()` を順に呼ぶ。
- [x] メールアドレス変更時に `currentUser` が取得できない場合、ユーザー向けに再ログインを促せる。
- [ ] `forgot-password` 画面から再設定メール送信後の成功表示を手作業で確認できる。
- [ ] 設定画面の `Security` セクションからメール変更確認メール送信を手作業で確認できる。

## 追加仕様: メール確認必須フロー

### 目的

- メール未確認のユーザーはサービスを利用開始できないようにする。
- ログイン失敗として扱うのではなく、確認待ちの状態であることを分かりやすく案内する。
- 確認メールの再送と、確認後のログイン完了をフロントエンドから自然に続けられるようにする。

### フロー

- フロントエンドでログインまたはサインアップしたあと、`session-login` を呼ぶ。
- Django backend は `verify_id_token()` の結果にある `email_verified` を確認する。
- `email_verified` が `false` の場合、session cookie は発行せず `403 EMAIL_NOT_VERIFIED` を返す。
- フロントエンドはこのエラーを受けると `/verify-email` へ遷移し、メール確認を促す。
- `verify-email` 画面では確認メールの再送と、確認完了後の再試行を行えるようにする。
- 通常 API 側でも `verify_session_cookie()` の結果の `email_verified` を見て、未確認ユーザーを弾く。

### 実装内容

- `backend/authentication/views.py` の `session-login` で `email_verified` を確認する。
- 未確認メールの場合は `403` と `EMAIL_NOT_VERIFIED` コードを返し、session cookie を発行しない。
- `backend/authentication/authentication.py` でも `verify_session_cookie()` の `email_verified` を確認する。
- `frontend/src/features/api/baseService.ts` が `status` `code` `detail` を持つ API エラーを扱えるようにする。
- `frontend/src/pages/VerifyEmail.tsx` を追加し、確認待ちページを実装する。
- `frontend/src/pages/Login.tsx` と `frontend/src/pages/Signup.tsx` は `EMAIL_NOT_VERIFIED` を受けたら `verify-email` へ遷移する。
- `frontend/src/features/api/authService.ts` に確認メール再送と確認後ログイン完了のメソッドを追加する。

### テスト項目

- [x] `session-login` は未確認メールに対して `403 EMAIL_NOT_VERIFIED` を返す。
- [x] 未確認メールの session cookie は通常 API 認証でも拒否される。
- [x] フロントエンドは `EMAIL_NOT_VERIFIED` を検知できる。
- [x] 未確認メール時、Firebase client のサインイン状態は維持して再送処理に使える。
- [x] `verify-email` 画面から確認メール再送処理を呼べる。
- [x] メール確認後に `session-login` を完了できる。
- [ ] 未確認ユーザーで login / signup したとき、`verify-email` 画面へ遷移することを手作業で確認できる。
