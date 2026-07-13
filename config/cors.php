<?php

return [
     'paths' => ['api/*', 'sanctum/csrf-cookie', 'login', 'register'],
'allowed_methods' => ['*'],
'allowed_origins' => ['http://localhost:3000', 'http://localhost:5173'], // ضع روابط React هنا
'allowed_origins_patterns' => [],
'allowed_headers' => ['*'],
'exposed_headers' => [],
'max_age' => 0,
'supports_credentials' => true, // مهم جداً للمصادقة
   ];
