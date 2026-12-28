// Bundled copy of newsletter-welcome.html so the welcome email ships with the serverless function.
export const NEWSLETTER_WELCOME_HTML_TEMPLATE = String.raw`<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="X-UA-Compatible" content="IE=edge" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light only" />
<meta name="supported-color-schemes" content="light only" />
<title>You're on the Naples List (your Wednesday preview inside)</title>
<!--
  NAPLES LIST WELCOME EMAIL (Email #1)
  Subject:   You're on the Naples List (your Wednesday preview inside)
  Preheader: Zero lead farms. Vetted 239 pros, real Collier County costs, and your first cheat sheet.
  Hero image: host newsletter-welcome-hero.jpg at https://napleslist.com/images/newsletter-welcome-hero.jpg
              (drop the file into public/images/newsletter-welcome-hero.jpg)
  From: Naples List <hello@napleslist.com>   Reply-To: hello@napleslist.com
  Unsubscribe: mailto:hello@napleslist.com?subject=Unsubscribe%20from%20Naples%20List
-->
<!--[if mso]>
<style>table,td,a{font-family:Arial,Helvetica,sans-serif !important;}</style>
<![endif]-->
<style>
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;0,9..144,700;1,9..144,600&family=Inter:wght@400;500;600;700&display=swap');
  body, table, td, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
  table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; }
  img { -ms-interpolation-mode:bicubic; border:0; outline:none; text-decoration:none; }
  a { text-decoration:none; }
  .serif { font-family:'Fraunces', Georgia, 'Times New Roman', serif !important; }
  .sans { font-family:'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important; }
  @media only screen and (max-width:600px) {
    .outer-pad { padding:0 !important; }
    .card { border-left:0 !important; border-right:0 !important; border-radius:0 !important; }
    .px { padding-left:24px !important; padding-right:24px !important; }
    .h1 { font-size:32px !important; line-height:36px !important; }
    .btn-cell { display:block !important; width:100% !important; padding:0 0 12px 0 !important; }
    .btn-link { display:block !important; }
    .issue-num { width:52px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:#FBF9F5;-webkit-font-smoothing:antialiased;">

<!-- Preheader (hidden inbox preview line) -->
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#FBF9F5;opacity:0;">Zero lead farms. Vetted 239 pros, real Collier County costs, and your first cheat sheet.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FBF9F5" style="background-color:#FBF9F5;">
  <tr>
    <td align="center" class="outer-pad" style="padding:32px 12px;">

      <!-- Card -->
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="card" bgcolor="#FBF8F1" style="width:100%;max-width:600px;background-color:#FBF8F1;border:1px solid #E8E0D2;border-radius:14px;overflow:hidden;">

        <!-- Top accent bar -->
        <tr>
          <td style="padding:0;font-size:0;line-height:0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="34%" height="6" bgcolor="#FF6B6B" style="height:6px;background-color:#FF6B6B;font-size:0;line-height:0;">&nbsp;</td>
                <td width="33%" height="6" bgcolor="#C5A059" style="height:6px;background-color:#C5A059;font-size:0;line-height:0;">&nbsp;</td>
                <td width="33%" height="6" bgcolor="#0E5664" style="height:6px;background-color:#0E5664;font-size:0;line-height:0;">&nbsp;</td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Hero -->
        <tr>
          <td style="padding:0;background-color:#F3EDE2;">
            <a href="https://napleslist.com" target="_blank" style="text-decoration:none;">
              <img src="https://napleslist.com/images/newsletter-welcome-hero.jpg" width="600" alt="Welcome to the Short List. Naples List: vetted Collier County home pros and honest local costs, every Wednesday." style="display:block;width:100%;max-width:600px;height:auto;border:0;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:bold;color:#0E5664;background-color:#F3EDE2;" />
            </a>
          </td>
        </tr>

        <!-- Live headline (reads cleanly with images off) -->
        <tr>
          <td class="px" style="padding:40px 48px 0 48px;">
            <p class="sans" style="margin:0 0 12px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#C5A059;">The Wednesday Brief &middot; Naples, FL</p>
            <h1 class="serif h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:38px;line-height:42px;font-weight:700;letter-spacing:-0.5px;color:#0E5664;">You're on the <span style="font-style:italic;color:#FF6B6B;">Naples List.</span></h1>
          </td>
        </tr>

        <!-- Neighbor opener -->
        <tr>
          <td class="px" style="padding:24px 48px 0 48px;">
            <p class="sans" style="margin:0 0 16px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:17px;line-height:27px;color:#1F2A2E;">Hi neighbor, I'm Patrick. I'm a homeowner here in Briarwood, and I'm glad you found us.</p>
            <p class="sans" style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:17px;line-height:27px;color:#1F2A2E;">I built Naples List because I got tired of national lead farms selling my phone number to 7 strangers every time I needed a pro. Here, you get the vetted local trades your Naples neighbors actually use.</p>
          </td>
        </tr>

        <!-- First useful thing -->
        <tr>
          <td class="px" style="padding:32px 48px 0 48px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border:1px solid #E8E0D2;border-radius:12px;">
              <tr>
                <td style="padding:24px 26px 22px 26px;border-left:4px solid #FF6B6B;border-radius:12px;">
                  <p class="sans" style="margin:0 0 6px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#FF6B6B;">Your first useful thing</p>
                  <p class="serif" style="margin:0 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:28px;font-weight:600;color:#0E5664;">Your Day 1 cheat sheet</p>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td width="22" valign="top" style="padding:7px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#C5A059;font-weight:700;">&#8594;</td>
                      <td valign="top" style="padding:7px 0;border-bottom:1px solid #F0E9DC;"><a href="https://napleslist.com/services" target="_blank" class="sans" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;font-weight:600;color:#0E5664;text-decoration:underline;">Browse Vetted 239 Pros</a></td>
                    </tr>
                    <tr>
                      <td width="22" valign="top" style="padding:7px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#C5A059;font-weight:700;">&#8594;</td>
                      <td valign="top" style="padding:7px 0;border-bottom:1px solid #F0E9DC;"><a href="https://napleslist.com/guides/home-watch-cost" target="_blank" class="sans" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;font-weight:600;color:#0E5664;text-decoration:underline;">Collier County Home Watch Cost Guide</a></td>
                    </tr>
                    <tr>
                      <td width="22" valign="top" style="padding:7px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#C5A059;font-weight:700;">&#8594;</td>
                      <td valign="top" style="padding:7px 0;"><a href="https://napleslist.com/guides" target="_blank" class="sans" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;font-weight:600;color:#0E5664;text-decoration:underline;">Read Local Guides</a></td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Wednesday issue preview -->
        <tr>
          <td class="px" style="padding:40px 48px 0 48px;">
            <p class="sans" style="margin:0 0 6px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#C5A059;">Every Wednesday morning</p>
            <h2 class="serif" style="margin:0 0 18px 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:32px;font-weight:700;color:#0E5664;">3 things you get every Wednesday</h2>

            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <!-- 01 -->
              <tr>
                <td class="issue-num" width="60" valign="top" style="padding:16px 0;border-top:1px solid #E8E0D2;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                    <td width="44" height="44" align="center" valign="middle" bgcolor="#0E5664" class="serif" style="width:44px;height:44px;background-color:#0E5664;border-radius:22px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:44px;font-weight:700;color:#FBF9F5;">01</td>
                  </tr></table>
                </td>
                <td valign="top" style="padding:16px 0 16px 6px;border-top:1px solid #E8E0D2;">
                  <p class="serif" style="margin:0 0 4px 0;font-family:Georgia,'Times New Roman',serif;font-size:19px;line-height:25px;font-weight:700;color:#0B3F4A;">01. The Neighbor's Note</p>
                  <p class="sans" style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:23px;color:#4D5A5E;">A short, candid Collier County homeowner dispatch from someone who lives here too.</p>
                </td>
              </tr>
              <!-- 02 -->
              <tr>
                <td class="issue-num" width="60" valign="top" style="padding:16px 0;border-top:1px solid #E8E0D2;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                    <td width="44" height="44" align="center" valign="middle" bgcolor="#FF6B6B" class="serif" style="width:44px;height:44px;background-color:#FF6B6B;border-radius:22px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:44px;font-weight:700;color:#FFFFFF;">02</td>
                  </tr></table>
                </td>
                <td valign="top" style="padding:16px 0 16px 6px;border-top:1px solid #E8E0D2;">
                  <p class="serif" style="margin:0 0 4px 0;font-family:Georgia,'Times New Roman',serif;font-size:19px;line-height:25px;font-weight:700;color:#0B3F4A;">02. Vetted 239 Pro Spotlight</p>
                  <p class="sans" style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:23px;color:#4D5A5E;">Licensed, insured local trades with direct phone numbers and zero lead-farm spam.</p>
                </td>
              </tr>
              <!-- 03 -->
              <tr>
                <td class="issue-num" width="60" valign="top" style="padding:16px 0;border-top:1px solid #E8E0D2;border-bottom:1px solid #E8E0D2;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                    <td width="44" height="44" align="center" valign="middle" bgcolor="#C5A059" class="serif" style="width:44px;height:44px;background-color:#C5A059;border-radius:22px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:44px;font-weight:700;color:#0B3F4A;">03</td>
                  </tr></table>
                </td>
                <td valign="top" style="padding:16px 0 16px 6px;border-top:1px solid #E8E0D2;border-bottom:1px solid #E8E0D2;">
                  <p class="serif" style="margin:0 0 4px 0;font-family:Georgia,'Times New Roman',serif;font-size:19px;line-height:25px;font-weight:700;color:#0B3F4A;">03. Collier County Cost &amp; Storm Playbook</p>
                  <p class="sans" style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:23px;color:#4D5A5E;">Honest local pricing benchmarks, scam red-flag alerts (like fake "$49 air duct" bait ads), August AC and hurricane prep.</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- CTAs -->
        <tr>
          <td align="center" class="px" style="padding:36px 32px 0 32px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" class="btn-table" style="margin:0 auto;">
              <tr>
                <td class="btn-cell" align="center" style="padding:0 6px 0 0;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                    <tr>
                      <td align="center" bgcolor="#FF6B6B" style="background-color:#FF6B6B;border-radius:999px;">
                        <a href="https://napleslist.com/services" target="_blank" class="sans btn-link" style="display:inline-block;padding:16px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:20px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;white-space:nowrap;">Browse Vetted 239 Pros</a>
                      </td>
                    </tr>
                  </table>
                </td>
                <td class="btn-cell" align="center" style="padding:0 0 0 6px;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                    <tr>
                      <td align="center" bgcolor="#FBF8F1" style="background-color:#FBF8F1;border:2px solid #0E5664;border-radius:999px;">
                        <a href="https://napleslist.com/guides/home-watch-cost" target="_blank" class="sans btn-link" style="display:inline-block;padding:14px 18px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:20px;font-weight:700;color:#0E5664;text-decoration:none;border-radius:999px;white-space:nowrap;">Read the Home Watch Cost Guide</a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
            <p class="sans" style="margin:16px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:20px;color:#4D5A5E;">Or <a href="https://napleslist.com/guides" target="_blank" style="color:#0E5664;font-weight:600;text-decoration:underline;">read all Local Guides</a></p>
          </td>
        </tr>

        <!-- Reply prompt -->
        <tr>
          <td class="px" style="padding:36px 48px 0 48px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F3EDE2" style="background-color:#F3EDE2;border-radius:12px;">
              <tr>
                <td style="padding:22px 26px;">
                  <p class="sans" style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:26px;color:#1F2A2E;"><strong style="color:#0E5664;">Hit reply</strong> and tell me the one home project or contractor headache you're dealing with in Naples right now. I read every reply personally, and replying also tells your inbox we belong here.</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Sign-off -->
        <tr>
          <td class="px" style="padding:32px 48px 40px 48px;">
            <p class="sans" style="margin:0 0 6px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1F2A2E;">See you Wednesday,</p>
            <p class="serif" style="margin:0 0 2px 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:32px;font-style:italic;font-weight:600;color:#0E5664;">Patrick</p>
            <p class="sans" style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:21px;color:#4D5A5E;">Founder, Naples List &middot; Briarwood, Naples</p>
            <p class="sans" style="margin:10px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:21px;color:#4D5A5E;">Need a trade vetted right now? Just reply, or write to <a href="mailto:hello@napleslist.com" style="color:#0E5664;font-weight:600;text-decoration:underline;">hello@napleslist.com</a>.</p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td class="px" align="center" bgcolor="#0E5664" style="padding:26px 48px 28px 48px;background-color:#0E5664;">
            <p class="serif" style="margin:0 0 6px 0;font-family:Georgia,'Times New Roman',serif;font-size:18px;line-height:24px;font-weight:600;color:#FBF9F5;">Naples List</p>
            <p class="sans" style="margin:0 0 10px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:20px;color:#F3EDE2;"><a href="https://napleslist.com" target="_blank" style="color:#F3EDE2;text-decoration:none;">napleslist.com</a> &middot; <a href="mailto:hello@napleslist.com" style="color:#F3EDE2;text-decoration:none;">hello@napleslist.com</a> &middot; Collier County, FL</p>
            <p class="sans" style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:18px;color:#C9D6D8;">You're receiving this because you joined the Naples List Wednesday Brief. <a href="mailto:hello@napleslist.com?subject=Unsubscribe%20from%20Naples%20List" style="color:#F3EDE2;text-decoration:underline;">Unsubscribe</a></p>
          </td>
        </tr>

      </table>
      <!-- /Card -->

    </td>
  </tr>
</table>
</body>
</html>
`;
