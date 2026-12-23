export const prerender = false; // Required to make this a dynamic API route in hybrid mode

import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ request }) => {
  try {
    const data = await request.formData();
    
    const firstName = data.get('firstName');
    const lastName = data.get('lastName');
    const email = data.get('email');
    const inquiryType = data.get('inquiryType');
    const message = data.get('message');
    const honeypot = data.get('organization_website_url'); // Our honeypot field
    const turnstileToken = data.get('cf-turnstile-response');

    // 1. Validation Layer 1: Honeypot
    // If a bot filled out the hidden honeypot field, we silently drop it but return 200 OK
    if (honeypot) {
      console.warn("Spam blocked by honeypot");
      return new Response(JSON.stringify({ success: true, message: 'Message sent successfully.' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 2. Validation Layer 2: Cloudflare Turnstile
    if (!turnstileToken) {
      return new Response(JSON.stringify({ success: false, message: 'Security check failed. Please verify you are human.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const secretKey = import.meta.env.TURNSTILE_SECRET_KEY;
    if (secretKey) {
      const turnstileVerify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `secret=${encodeURIComponent(secretKey)}&response=${encodeURIComponent(turnstileToken as string)}`,
      });

      const turnstileResult = await turnstileVerify.json();
      if (!turnstileResult.success) {
        console.error("Turnstile verification failed", turnstileResult);
        return new Response(JSON.stringify({ success: false, message: 'Security verification failed.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    } else {
      console.warn("No TURNSTILE_SECRET_KEY found. Skipping Turnstile verification (DEV ONLY).");
    }

    // 3. Process Email via Brevo REST API
    const brevoApiKey = import.meta.env.BREVO_API_KEY;
    
    if (!brevoApiKey) {
      console.error("No BREVO_API_KEY found.");
      return new Response(JSON.stringify({ success: false, message: 'Server configuration error.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const emailHtml = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <h2 style="color: #0052CC;">New Contact Form Inquiry</h2>
          <p><strong>Name:</strong> ${firstName} ${lastName}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Inquiry Type:</strong> ${inquiryType}</p>
          <hr style="border: 1px solid #eee; my-4;" />
          <p><strong>Project Details:</strong></p>
          <p style="white-space: pre-wrap;">${message}</p>
        </body>
      </html>
    `;

    const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': brevoApiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        sender: { name: 'TechSeed Website', email: 'no-reply@techseed.lk' }, // Ensure this domain is verified in Brevo
        to: [{ email: 'hello@techseed.lk', name: 'TechSeed Sales' }],
        replyTo: { email: email, name: `${firstName} ${lastName}` },
        subject: `Website Inquiry: ${inquiryType} - ${firstName} ${lastName}`,
        htmlContent: emailHtml
      })
    });

    if (!brevoResponse.ok) {
      const errorData = await brevoResponse.json();
      console.error("Brevo API Error:", errorData);
      return new Response(JSON.stringify({ success: false, message: 'Failed to send email via Brevo.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Success response
    return new Response(JSON.stringify({ success: true, message: 'Message sent successfully.' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error("Error processing form:", error);
    return new Response(JSON.stringify({ success: false, message: 'An unexpected error occurred.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
