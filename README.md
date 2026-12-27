# GKSN Games — Workspace

Next.js App Router, TypeScript, Prisma ORM ve MySQL ile geliştirilen, Türkçe bir ekip proje yönetim paneli.

## Neler var?

- Master Admin hesapları; yönetim panelinden Normal Üye veya Master Admin oluşturma, üyelik tipini değiştirme, geçici şifre sıfırlama ve hesabı etkinleştirme/devre dışı bırakma. Kendi yönetici hesabını yönetim panelinden devre dışı bırakma veya rolünü değiştirme engellenir.
- Üyeler kendi projelerini oluşturabilir; Master Admin tüm projeleri, normal üyeler kendi oluşturdukları veya eklendikleri projeleri görür.
- Her projede otomatik görev, genel not, dosya, üye ve hareket geçmişi bölümleri bulunur.
- Görev oluşturma, proje üyesine atama, başlangıç/bitiş tarihi, aylık takvim, başlık/açıklama araması, kişi ve durum filtresi, yapıldı/yapılmadı durumu, yeniden açma, görev notları ve işlemi yapan kullanıcı bilgisi.
- Genel proje notlarını ekleme; proje sahibi/admin veya notun yazarı tarafından düzenleme/silme.
- Görsel, Word, Excel, PowerPoint, PDF, metin ve ZIP dosyaları; yetkili indirme ve silme; resim, PDF, Excel (.xls/.xlsx), Word (.doc/.docx) ve metin dosyaları modal içinde önizlenebilir.
- Proje ilerleme yüzdesi ve işlem geçmişi; son 100 hareket arayüzde görüntülenir, tamamı veritabanında saklanır.
- Güvenli oturum çerezi, scrypt parola hash'i, giriş denemesi sınırı, geçici şifreyi zorunlu değiştirme, sunucu tarafında proje bazlı yetki kontrolü.

## Gereksinimler

- Node.js 22.12+ (Node.js 24 LTS önerilir)
- MySQL 8.4 (yerel MySQL sunucusu, Docker gerekmiyor)
- npm

## Yerel kurulum

Önce MySQL'i kurup çalıştırın, geliştirme için ayrı bir kullanıcı ve veritabanı açın:

```sql
CREATE DATABASE gksn_games CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'gksn'@'localhost' IDENTIFIED BY 'GUCLU_BIR_YEREL_SIFRE';
GRANT ALL PRIVILEGES ON gksn_games.* TO 'gksn'@'localhost';
```

MySQL kullanıcısının host'unu dağıtım ortamınıza göre uyarlayın. Prisma migrate dev için ayrı bir shadow database ve gerekli ek yetkiler gerekebilir; mevcut migration'ı uygulamak için aşağıda migrate deploy kullanılır.

```bash
git clone https://github.com/denizgoksann/gksn_games.git
cd gksn_games
npm ci
cp .env.example .env
```

Windows PowerShell'de son komut: `Copy-Item .env.example .env`.

.env dosyasında DATABASE_URL, MASTER_ADMIN_NAME, MASTER_ADMIN_EMAIL ve MASTER_ADMIN_PASSWORD değerlerini doldurun. Şifre boş olamaz ve en fazla 128 karakter olabilir; minimum uzunluk kaldırılmıştır ancak özellikle Master Admin için güçlü ve benzersiz şifre kullanılması önerilir. Varsayılan admin şifresi yoktur. URL içindeki özel karakterleri URL-encode edin. Yerel HTTP için SECURE_COOKIES=false kullanın; HTTPS üretim ortamında true yapın.

```bash
npm run db:deploy
npm run db:seed
npm run dev
```

http://localhost:3000 adresinden .env dosyasında belirlediğiniz Master Admin e-posta ve şifresiyle giriş yapın. Seed tekrar çalıştırılırsa mevcut admin parolasını değiştirmez.

## Yetkiler

| İşlem | Master Admin | Proje sahibi | Proje üyesi |
|---|---|---|---|
| Üye hesabı oluştur / devre dışı bırak | Evet | Hayır | Hayır |
| Proje oluştur | Evet | Evet | Evet |
| Proje görüntüle | Tümü | Kendi projeleri | Üye olduğu projeler |
| Proje ayarları / üyelik | Evet | Evet | Hayır |
| Görev oluştur / görev notu ekle | Evet | Evet | Evet |
| Görev atamasını değiştir | Evet | Evet | Görevi oluşturan |
| Görev durumu | Evet | Evet | Oluşturan veya atanan |
| Genel not/dosya ekle | Evet | Evet | Evet |
| Not düzenle/sil veya dosya sil | Evet | Evet | Kendi kaydı |

Proje üyeliği kaldırıldığında açık görevler atamasız kalır. Üyeler sistemden silinmez; devre dışı bırakılarak geçmiş kayıtları korunur.

## Test

```bash
npx prisma validate
npm run typecheck
npm test
npm run build
```

Uçtan uca test için ayrı, boş bir **test veritabanı** kullanın. Test veritabanıyla aynı .env değişkenlerini sağlayın, migration ve seed işlemlerini çalıştırın. Testler gerçek kayıt oluşturur; üretim veritabanında çalıştırmayın.

```bash
npm run db:deploy
npm run db:seed
npm run build
npx playwright install chromium
npm run test:e2e
```

E2E testi Master Admin girişi, üye ekleme, ilk giriş şifre değişikliği, proje erişimi, görev atama/tamamlama, görev notu, proje notu, dosya yükleme/indirme, işlem geçmişi ve yetkisiz erişimi sınar. CI, test için geçici MySQL hizmeti kullanır.

## Mevcut kurulumu güncelleme

`git pull origin main`, `npm ci`, `npm run db:deploy`, `npm run dev` komutlarını çalıştırın. Tarih migration'ı mevcut görevleri korur; tarihsiz görevleri düzenleyerek takvime ekleyebilirsiniz. İki tarih girilirse başlangıç ve bitiş günleri dahil gösterilir.

## Dosya saklama ve dağıtım notları

- İlk sürümde yüklenen dosyalar MySQL'de LONGBlob olarak saklanır. Böylece proje yedeği dosyaları da içerir. Tek dosya boyutu 10 MB ile sınırlıdır; MySQL max_allowed_packet değerini en az 32 MB tutun.
- Dosya uzantıları sınırlandırılır, dosyalar yürütülmez. İndirmeler yetkili olarak sunulur. Önizlemeler de aynı erişim denetiminden geçer; resimler ve PDF tarayıcıda, Excel okunabilir tabloda, DOCX temizlenmiş belge içeriği ve eski DOC metin olarak gösterilir. Office makroları çalıştırılmaz. Orijinal Word sayfa düzeni ve gömülü görseller birebir korunmayabilir; Excel önizlemesi 25 sayfa, sayfa başına 150 satır ve 30 sütun gösterir. PDF görüntüsü tarayıcı PDF desteğine bağlıdır. İçerik/malware taraması bu sürümde yoktur. Güvenilmeyen dosyaları açmadan tarayın.
- MySQL 8.4'ün caching_sha2_password kimlik doğrulaması için yerel loopback adreslerinde RSA açık anahtarı alınabilir. Uzak sunucularda otomatik anahtar alımı yapılmaz; güvenilir TLS sertifika otoritesi için MYSQL_TLS_CA_FILE tanımlayın. Özel ağda sabit RSA anahtarını MYSQL_RSA_PUBLIC_KEY_FILE ile tanımlamak mümkündür. Uzak veritabanı için doğrulanmış TLS ve kısıtlı ağ erişimi önerilir. HTTPS, güvenli çerezler, yedek ve kaynak limitleri üretimde yapılandırılmalıdır.
- Docker dağıtımı için aşağıdaki tek imajlı kurulumu kullanın. MySQL ayrı bir sunucu hizmetidir; yüklenen dosyalar dahil tüm uygulama verileri MySQL'de kalır.

## Docker ile Plesk dağıtımı

**Tek imaj / tek uygulama container'ı.** Dockerfile, Node.js 24 ile uygulamayı derler, sadece çalışma zamanı bağımlılıklarını ve Prisma migration/seed komutlarını içeren, root olmayan bir kullanıcı ile çalışan üretim imajı oluşturur. MySQL imajın içinde değildir. Build sırasında üretim veritabanına veya şifrelerine ihtiyaç yoktur. `.env` dosyaları, anahtar ve sertifikalar build kapsamının dışındadır.

### 1. Plesk'te veritabanını hazırlayın

Plesk'in Databases bölümünde bir MySQL/MariaDB veritabanı ve sadece o veritabanına yetkili kullanıcı oluşturun. Var olan veritabanına geçiş yapacaksanız önce yedek alın. Migration'lar tabloları oluşturmak/değiştirmek için gerekli DDL yetkilerine ihtiyaç duyar. Tek dosya 10 MB olduğundan `max_allowed_packet` en az 32 MB olmalıdır.

Plesk Docker normal köprü (bridge) ağı kullanırsa container içindeki `127.0.0.1` Plesk sunucusu değil container'ın kendisidir. Sunucuda Docker bridge adresini öğrenebilirsiniz:

```bash
docker network inspect bridge --format '{{(index .IPAM.Config 0).Gateway}}'
```

Çıkan özel ağ adresini (veya erişilebilen özel MySQL DNS adını) `DB_HOST` olarak girin. MySQL'in bu adreste dinlemesi ve veritabanı kullanıcısının container'ın özel ağından erişimine izin verilmesi gerekir. 3306'yı internete açmayın; mevcut siteleri etkileyebilecek MySQL ayarlarını değiştirmeden önce yöneticinizle doğrulayın. Uzak sunucularda doğrulanmış TLS kullanın.

### 2. İmajı oluşturun

Plesk Linux sunucusunda proje reposunu çekip (özel repo ise yetkili GitHub erişimiyle) proje klasöründe:

```bash
docker build -t gksn-games:latest .
```

MacBook'ta oluşturup farklı mimarideki sunucuya taşıyacaksanız sunucu mimarisini `uname -m` ile doğrulayın. Örneğin Linux x86_64 için `docker buildx build --platform linux/amd64 --load -t gksn-games:latest .` kullanın. Yerelde oluşturulan imajı `docker save` / `docker load` ile sunucuya aktarabilirsiniz. Alternatif olarak GitHub Actions > Docker image > Run workflow ekranında `export_image` seçeneğini açın. Başarılı test sonunda indirilebilir Linux x86_64 imaj arşivi oluşur; artifact ZIP'ini açın ve arşivi sunucuda `docker load -i gksn-games-linux-amd64.tar.gz` ile yükleyin. Çalışan container'ın snapshot'ını alarak imaj oluşturmayın; ortam değişkenleri hassastır.

### 3. Plesk Docker ayarları

Plesk Docker'da yerel `gksn-games:latest` imajını çalıştırın. Container adı `gksn-games`, iç port **3000**, kullanılmayan sabit bir dış port (ör. 3100) seçin. Otomatik yeniden başlatmayı etkinleştirin. Environment variables bölümüne aşağıdakileri girin (değerler örnektir):

| Değişken | Değer / açıklama |
|---|---|
| DB_HOST | Plesk MySQL'in erişilebilir özel ağ adresi |
| DB_PORT | 3306 |
| DB_NAME | Plesk'teki veritabanı adı |
| DB_USER | Plesk'teki veritabanı kullanıcısı |
| DB_PASSWORD | Veritabanı kullanıcısının gerçek şifresi |
| MASTER_ADMIN_NAME | İlk adminin adı (varsayılan: Master Admin) |
| MASTER_ADMIN_EMAIL | İlk adminin e-postası |
| MASTER_ADMIN_PASSWORD | İlk adminin güçlü şifresi |
| SECURE_COOKIES | true (HTTPS) |
| MIGRATE_ON_START | true (varsayılan) |

`DB_PASSWORD` özel karakter içerebilir; bağlantı URL'si otomatik olarak güvenli biçimde oluşturulur. İsterseniz DB_* yerine sadece mevcut `DATABASE_URL` değişkenini kullanabilirsiniz (URL içindeki özel karakterleri URL-encode edin); DATABASE_URL doluysa önceliklidir. Şifreleri Git'e, Dockerfile'a, imaj build argümanlarına veya loglara koymayın. Docker/Plesk yönetici yetkisi olan kişiler container ortam değişkenlerini görebilir.

MySQL 8 caching_sha2_password için doğrulanmış TLS kullanılıyorsa CA sertifikası dosyasını container'a salt okunur mount edin, `MYSQL_TLS_CA_FILE` değerini container içindeki mutlak yola ayarlayın. CLI ve uygulama aynı CA'yı kullanır. Özel ağda, TLS yerine kullanılması gerekiyorsa sabit RSA açık anahtarı için `MYSQL_RSA_PUBLIC_KEY_FILE` ayarlanabilir; RSA yalnızca giriş parolasını korur, veri trafiğini şifrelemez.

Container başlangıçta `prisma migrate deploy` çalıştırır. Boş veritabanında Master Admin oluşturur; etkin admin zaten varsa hiçbir parola veya üyelik değiştirmez. İlk başarılı kurulumdan sonra MASTER_ADMIN_PASSWORD değişkenini container ayarlarından kaldırabilirsiniz. Başlangıçta DB bağlantısı/migration/ilk admin kurulumu hata verirse uygulama açılmaz. DB'yi önceden migrate etmek istiyorsanız aynı imajla `npm run db:deploy` komutunu kullanın, sonra MIGRATE_ON_START=false ile başlatın.

### 4. HTTPS ve domain

Plesk domain/subdomain ayarlarında **Docker Proxy Rules** bölümünden `/` için container'ı ve sabit port eşlemesini seçin. HTTPS sertifikası kurun ve HTTP'yi HTTPS'e yönlendirin. Proxy orijinal Host/Origin bilgileriyle çalışmalıdır; yükleme sınırını en az 12 MB olacak şekilde ayarlayın. Uygulama portunu doğrudan internete açmayın, yalnızca Plesk reverse proxy üzerinden sunun. Docker sağlık kontrolü `/api/health` yolundan hem web sunucusunu hem veritabanı erişimini kontrol eder.

Alternatif olarak Linux SSH üzerinden, yalnızca aynı Plesk sunucusundaki MySQL loopback'te dinliyorsa **host network** ile tek container çalıştırılabilir. Bu durumda web uygulaması da sadece loopback'te dinler. Sunucuda Git kapsamı dışında, sadece yetkili kullanıcıya okunabilir bir env dosyası hazırlayın (örn. `chmod 600 /root/gksn-games.env`) ve yukarıdaki değerleri doldurup DB_HOST=127.0.0.1 yapın:

```bash
docker run -d --name gksn-games --restart unless-stopped \
  --network host --env-file /root/gksn-games.env \
  -e BIND_HOST=127.0.0.1 -e PORT=3100 gksn-games:latest
```

Host network kullanıldığında Docker port eşlemesi kullanılmaz; domain reverse proxy'sini Plesk'te 127.0.0.1:3100'e yönlendirmek gerekir. Bu seçenek Plesk Docker Proxy Rules arayüzü yerine sunucu yöneticisinin proxy yapılandırmasını gerektirebilir.

### 5. Güncelleme ve yedek

Veritabanını (LONGBlob dosyaları dahil) yedekleyin; yeni kodu çekip imajı tekrar build edin ve **aynı ortam değişkenleriyle** container'ı yeni imajdan yeniden oluşturun. Migration'lar başlangıçta uygulanır. Uygulamanın kalıcı verileri container'da tutulmadığından ekstra veri volume'u gerekmez (TLS/RSA dosyaları için salt okunur mount gerekebilir). Sürüm geri dönüşünde migration'ların eski kodla uyumluluğunu kontrol edin. `docker logs gksn-games` ve `docker inspect --format '{{.State.Health.Status}}' gksn-games` ile durumu kontrol edin.

GitHub Actions'taki Docker image iş akışı, imajı gerçek Docker üzerinde derler, ayrı geçici MySQL'e ortam değişkenleriyle bağlanıp migration ve ilk admin kurulumunu yapar, tarayıcı testlerini çalıştırır ve container yeniden oluşturulduğunda dosyaların kaldığını kontrol eder. CI veritabanı yalnızca test içindir; Plesk'teki gerçek veritabanına bağlanmaz.
