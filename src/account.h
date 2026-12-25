#pragma once
#include "game.h"
namespace account {
struct Session { string name,id,token,xuid,client; };
Session current();
void skin(const string&,bool,const string&);
void command(const string&,Send);
void cancel();
}
