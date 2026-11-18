# PHP-JWT

Package: firebase/php-jwt 7.2.1, BSD-3-Clause (LICENSE included).
Official source: https://github.com/googleapis/php-jwt
Pinned commit: 0501f5729b9e2448516674aff07c7d1727869b8e
Packagist: https://packagist.org/packages/firebase/php-jwt
Downloaded archive SHA256: 22aac93a4ef3d44eac8c97880937b495d8a9af30b3e3c2930f05c4ee53c16c02

Vendored src files retain upstream behavior. The namespace is changed from
Firebase\JWT to TCNexusVendor\JWT to isolate this dependency from other WordPress plugins.
Only the RS256 verifier/JWK path is used; no remote key URLs from token headers are followed.
