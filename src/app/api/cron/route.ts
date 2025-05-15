import dayjs from 'dayjs';
import type { NextRequest } from 'next/server';
import { env } from '~/env';
import { db } from '~/server/db';
import { sendSMS, type SendSMSParams } from '~/server/sms';

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (env.NODE_ENV != 'development') {
    // Check secret in any non-dev environment
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
      return new Response('Unauthorized', {
        status: 401,
      });
    }
  }
  const smsList = await getMealReminderSMS()
  if (env.NODE_ENV == 'development') {
    return Response.json({
      success: true,
      info: 'SMS not sent in development mode; but this is the list of SMS that would have been sent',
      ...smsList
    });
  }
  else {
    await Promise.all(smsList.map(([to, message]) => sendSMS(to, message)))
    return Response.json({ success: true });
  }
}

const getMealReminderSMS = async () => {
  const groups = await db.group.findMany({
    include: {
      users: {
        where: {
          NOT: {
            phoneNumber: null,
          }
        }
      },
      recipes: {
        where: {
          meals: {
            some: {
              datetime: {
                gte: new Date(new Date().setHours(0)),
                lte: new Date(new Date().setDate(new Date().getDate() + 1)),
              }
            },
          }
        },
        include: {
          meals: {
            where: {
              datetime: {
                gte: new Date(new Date().setHours(0)),
                lte: new Date(new Date().setDate(new Date().getDate() + 1)),
              }
            },
            select: {
              servings: true,
              datetime: true,
              id: true,
            }
          }
        }
      }
    },
  })

  const smsToSend: SendSMSParams[] = [];
  groups.forEach(group => {
    const meals: { datetime: Date, title: string, servings: number }[] = []
    for (const recipe of group.recipes) {
      for (const meal of recipe.meals) {
        meals.push({ datetime: meal.datetime, title: recipe.name, servings: meal.servings })
      }
    }

    meals.sort((a, b) => a.datetime.getTime() - b.datetime.getTime())
    let message = `FoodManager daily update:\n`
    for (const meal of meals) {
      if (dayjs(meal.datetime).isBefore(dayjs().subtract(1, 'hour')) || dayjs(meal.datetime).isAfter(dayjs().set('hour', 23).set('minute', 59))) {
        continue
      }
      message += `- ${dayjs(meal.datetime).format('HH:mm')}: ${meal.title} (${meal.servings} servings)\n`
    }

    for (const user of group.users) {
      if (user.phoneNumber) {
        smsToSend.push([user.phoneNumber, message] as SendSMSParams);
      }
    }
  })
  return smsToSend
}