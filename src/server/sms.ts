import { env } from "../env";

export const sendSMS = async (to: string, message: string) => {
    const username = env.SMS_46ELKS_API_USERNAME
    const password = env.SMS_46ELKS_API_PASSWORD
    
    if (username == undefined || password == undefined) {
        console.warn("46elks credentials not set - skipping SMS sending")
        return
    }
    
    const content = {
        from: "FoodManager",
        to: to,
        message: message
    }
    const contentEnc = new URLSearchParams(content)
    const auth = Buffer.from(username + ":" + password).toString("base64");
    
    fetch("https://api.46elks.com/a1/sms", {
        method: "post",
        body: contentEnc.toString(),
        headers: { "Authorization": "Basic " + auth }
    })
    .catch(err => console.error(err))
}

export type SendSMSParams = Parameters<typeof sendSMS>;