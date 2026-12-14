#pragma once
#include "game.h"
namespace account {
struct Session { string name,id,token,xuid,client; bool offline=false; };
Session current();
void command(const string&,Send);
void cancel();
}
