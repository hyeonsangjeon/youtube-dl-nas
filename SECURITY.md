# Security policy

## Report a security issue privately

[Open the private report form](https://github.com/hyeonsangjeon/youtube-dl-nas/security/advisories/new) while signed in to GitHub.

You can also open the [Security tab](https://github.com/hyeonsangjeon/youtube-dl-nas/security) in the original repository and choose **Report a vulnerability**. If the button is missing, check that you are signed in and viewing the original repository, then try the direct link above. If neither works, open a public issue asking **only** for a private contact channel. Keep all technical details private.

Include the following in the private report when available.

- The release tag or Docker image digest, deployment type and relevant configuration.
- The expected behavior, what happened instead and who could be affected.
- The smallest safe reproduction using test data on a system you control.
- The installed `yt-dlp --version` if the behavior involves the downloader.

Remove account details, passwords, cookies, invitation codes, API tokens, private URLs and media from examples, logs and screenshots. Never put sensitive details or a proof of concept in a public issue, discussion or pull request.

Keep follow-up information in the private advisory so maintainers can coordinate a fix and disclosure with you. [GitHub’s private reporting guide](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately) explains how to track a submission.

## Supported version

Security fixes target the latest tagged release and the current Docker image. Keep the metadata volume private, restrict access to the NAS and use HTTPS. If you suspect a device is lost, revoke its registration from another trusted browser and rotate any affected credentials.
