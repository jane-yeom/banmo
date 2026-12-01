# 로컬 개발 DB 준비: backend/.env.development 의 DATABASE_URL 기준으로
# 계정(role)과 DB를 만들거나 비밀번호를 맞춘다. (127.0.0.1 은 pg_hba.conf 에서 trust 라 관리자 비밀번호 불필요)
$ErrorActionPreference = 'Stop'
$psql = 'D:\Program Files\PostgreSQL\16\bin\psql.exe'
$envFile = Join-Path $PSScriptRoot '..\backend\.env.development'

$line = (Select-String -Path $envFile -Pattern '^DATABASE_URL=(.*)$').Matches[0].Groups[1].Value.Trim()
$uri  = [uri]$line
$user, $pw = $uri.UserInfo.Split(':', 2)
$user = [uri]::UnescapeDataString($user)
$pw   = [uri]::UnescapeDataString($pw).Replace("'", "''")
$db   = $uri.AbsolutePath.Trim('/')

$roleSql = "DO `$`$BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$user') THEN CREATE ROLE `"$user`" LOGIN PASSWORD '$pw'; ELSE ALTER ROLE `"$user`" LOGIN PASSWORD '$pw'; END IF; END`$`$;"
& $psql -U postgres -h 127.0.0.1 -d postgres -v ON_ERROR_STOP=1 -c $roleSql

$exists = & $psql -U postgres -h 127.0.0.1 -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$db'"
if ($exists -ne '1') {
  & $psql -U postgres -h 127.0.0.1 -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE `"$db`" OWNER `"$user`""
  Write-Host "DB '$db' 생성 완료"
} else {
  & $psql -U postgres -h 127.0.0.1 -d postgres -c "ALTER DATABASE `"$db`" OWNER TO `"$user`""
  Write-Host "DB '$db' 이미 있음 (소유자만 맞춤)"
}
Write-Host "계정 '$user' 준비 완료"
