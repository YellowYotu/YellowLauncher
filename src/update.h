#pragma once
#include "game.h"
namespace updates {
bool worker(const wstring& args);
void command(const string& action,Send send);
bool restart();
void finish();
}
