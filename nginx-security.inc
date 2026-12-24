# Header bảo vệ, include trong MỌI location của nginx.conf có add_header (nginx không kế thừa add_header
# từ cấp trên khi location đã khai riêng). Location mới phải include tệp này.
add_header X-Frame-Options SAMEORIGIN always;
add_header Content-Security-Policy "frame-ancestors 'self'" always;
add_header Strict-Transport-Security "max-age=31536000" always;
add_header X-Content-Type-Options nosniff always;
