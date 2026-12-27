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
- Dockerfile ve Docker Compose bu aşamaya dahil edilmedi; yerel ve CI testlerinden sonra dağıtım aşamasında hazırlanacaktır.
