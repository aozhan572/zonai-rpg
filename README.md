# ZONAI RPG — Online Starter

Bu paket, ZONAI RPG'nin çevrimiçi sürümü için başlangıç projesidir.

## İçerik
- E-posta/şifre kayıt ve giriş (Supabase Auth)
- Oyun içi takma adla oyuncu profili
- Gerçek çevrimiçi arkadaşlık isteği gönderme/kabul etme
- XP tabanlı liderlik tablosu görünümü
- Mobil uyumlu tasarım ve PWA manifesti (masaüstüne kurulabilir web uygulaması)

## Güvenlik notları
- Gerçek ad profilde tutulmaz ve diğer oyunculara gösterilmez.
- Şifreyi uygulama saklamaz; Supabase Auth yönetir.
- `service_role` / secret anahtarını frontend'e koyma.
- Bu başlangıç sürümünde XP ve seviye tarayıcıdan değiştirilemez. Görev ödülleri, sunucu tarafında doğrulanan bir Edge Function ile eklenmelidir.
- Hesap/hosting servislerini kurarken bir ebeveyn veya vasiden yardım al. Gerçek e-posta adresini, şifreni veya API anahtarlarını sohbet içinde paylaşma.

## Kurulum
1. Node.js LTS kurulu olmalı.
2. Bu klasörde terminal aç:
   ```bash
   npm install
   ```
3. `.env.example` dosyasını `.env` olarak kopyala.
4. Supabase projesinden Project URL ve public anon/publishable key değerlerini `.env` içine gir.
5. Supabase SQL Editor'de `supabase/schema.sql` dosyasının tamamını çalıştır.
6. Supabase Authentication > URL Configuration bölümünde yerel geliştirme adresini (`http://localhost:5173`) ekle.
7. Terminalde:
   ```bash
   npm run dev
   ```
8. Tarayıcıda terminalin verdiği yerel adresi aç.

## Yayınlama ve masaüstü
- Önce web sürümünü bir hosting servisine dağıt.
- HTTPS altında manifest sayesinde Chrome/Edge üzerinden uygulama olarak kurulabilir.
- İleride Windows masaüstü paketi için Tauri gibi bir sarmalayıcı eklenebilir.

## Bilinen kapsam sınırı
Bu paket canlı bir Supabase projesine bağlı değildir; Supabase URL/anahtarı ve SQL kurulumu yapılmadan kayıt/giriş çalışmaz. Sıralama şu an profillerdeki XP değerini okur; XP ödül sistemi sonraki güvenli sunucu aşamasında kurulacaktır.
