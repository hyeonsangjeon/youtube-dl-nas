<!doctype html>
<html lang="{{locale}}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="referrer" content="same-origin">
    <title>youtube-dl NAS</title>
    <script defer src="/youtube-dl/static/logical_js/phone-share.js?v={{app_version}}"></script>
</head>
<body>
    <form id="review-link" method="post" action="/youtube-dl/review">
        <input type="hidden" name="text">
        <noscript><a href="/youtube-dl">{{t('workspace.downloads')}}</a></noscript>
    </form>
</body>
</html>
