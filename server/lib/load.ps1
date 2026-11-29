# Dot-source ARVA server modules. Expects $root in caller scope.
# Nested Join-Path (no "\") so paths work on Windows and Linux.
$arvaLib = Join-Path (Join-Path $root "server") "lib"
. (Join-Path $arvaLib "host-state.ps1")
. (Join-Path $arvaLib "http.ps1")
. (Join-Path $arvaLib "catalog-helpers.ps1")
. (Join-Path $arvaLib "rate-limit.ps1")
. (Join-Path $arvaLib "notify.ps1")
. (Join-Path $arvaLib "auth.ps1")
. (Join-Path $arvaLib "products.ps1")
. (Join-Path $arvaLib "settings.ps1")
. (Join-Path $arvaLib "orders.ps1")
. (Join-Path $arvaLib "chat.ps1")
. (Join-Path $arvaLib "static.ps1")
. (Join-Path $arvaLib "maintenance.ps1")
